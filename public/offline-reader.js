// Read-only offline view. Reads the copy Crono US keeps in IndexedDB
// (decision 3, 26/10/2026): "lo mío", the published program and the repertoire
// of the next meetings. It never writes data and never calls the network.
// Text is always inserted with textContent, never as HTML.
(function () {
  var TTL = 7 * 24 * 60 * 60 * 1000;
  var SKEW = 5 * 60 * 1000;
  var DB = "crono-offline";
  var ZONE = "America/Argentina/Buenos_Aires";
  function expired(syncedAt, now) {
    var t = Date.parse(syncedAt);
    return !isFinite(t) || now < t - SKEW || now - t >= TTL;
  }
  function el(doc, tag, text) {
    var node = doc.createElement(tag);
    if (text != null) node.textContent = String(text);
    return node;
  }
  function when(iso, opts) {
    return new Date(iso).toLocaleString(
      "es-AR",
      Object.assign({ timeZone: ZONE }, opts),
    );
  }
  function section(doc, root, title) {
    var s = el(doc, "section");
    s.appendChild(el(doc, "h2", title));
    root.appendChild(s);
    return s;
  }
  var STATUS = {
    pending: "Pendiente",
    confirmed: "Confirmado",
    unavailable: "No disponible",
  };
  function render(doc, root, snapshot, now) {
    root.textContent = "";
    if (!snapshot || expired(snapshot.syncedAt, now)) {
      root.appendChild(
        el(
          doc,
          "p",
          "No hay datos guardados en este dispositivo. Conectate para cargarlos.",
        ),
      );
      return false;
    }
    root.appendChild(
      el(
        doc,
        "p",
        "Última sincronización: " +
          when(snapshot.syncedAt, {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
          }) +
          ". Solo lectura.",
      ),
    );
    var mine = section(doc, root, "Lo mío");
    if (!snapshot.mine.length)
      mine.appendChild(el(doc, "p", "No tenés asignaciones guardadas."));
    snapshot.mine.forEach(function (a) {
      var line = [a.role, a.team, a.activity].filter(Boolean).join(" · ");
      mine.appendChild(
        el(
          doc,
          "p",
          a.title +
            " — " +
            when(a.starts_at, {
              weekday: "short",
              day: "2-digit",
              month: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
              hourCycle: "h23",
            }) +
            (line ? " — " + line : "") +
            " (" +
            (STATUS[a.status] || a.status) +
            ")",
        ),
      );
    });
    snapshot.meetings.forEach(function (m) {
      var s = section(
        doc,
        root,
        m.title + " · " + m.date.split("-").reverse().join("/"),
      );
      var list = el(doc, "ul");
      var songs = [];
      m.blocks.forEach(function (b) {
        list.appendChild(
          el(
            doc,
            "li",
            b.start +
              " " +
              (b.free ? "Libre" : b.name) +
              " (" +
              Math.round(b.durationSeconds / 60) +
              " min)",
          ),
        );
        b.songs.forEach(function (song) {
          songs.push(song.title + (song.artist ? " — " + song.artist : ""));
        });
      });
      s.appendChild(list);
      if (songs.length) {
        s.appendChild(el(doc, "h3", "Repertorio"));
        var repertoire = el(doc, "ul");
        songs.forEach(function (text) {
          repertoire.appendChild(el(doc, "li", text));
        });
        s.appendChild(repertoire);
      }
    });
    return true;
  }
  function load(idb, done) {
    try {
      var open = idb.open(DB, 1);
      open.onupgradeneeded = function () {
        open.result.createObjectStore("kv");
      };
      open.onerror = function () {
        done(null);
      };
      open.onsuccess = function () {
        var db = open.result;
        try {
          var get = db
            .transaction("kv", "readonly")
            .objectStore("kv")
            .get("snapshot");
          get.onsuccess = function () {
            db.close();
            done(get.result || null);
          };
          get.onerror = function () {
            db.close();
            done(null);
          };
        } catch (e) {
          db.close();
          done(null);
        }
      };
    } catch (e) {
      done(null);
    }
  }
  // Pilot diagnostics: remember that the copy was opened (and how old it was)
  // so the app sends it when it is online again. Same key as
  // src/lib/diagnostics-queue.ts. Never throws.
  var QUEUE = "crono-diagnostics-queue";
  function queueOpened(storage, syncedAt, now) {
    try {
      var list = [];
      try {
        list = JSON.parse(storage.getItem(QUEUE) || "[]");
      } catch (e) {
        list = [];
      }
      if (!Array.isArray(list)) list = [];
      var age = Math.round(now - Date.parse(syncedAt));
      if (!isFinite(age)) return;
      list.push({ event: "offline_copy_opened", valueMs: Math.max(0, age) });
      storage.setItem(QUEUE, JSON.stringify(list.slice(-20)));
    } catch (e) {
      /* diagnostics must never break the offline copy */
    }
  }
  var api = {
    expired: expired,
    render: render,
    load: load,
    queueOpened: queueOpened,
  };
  if (typeof self !== "undefined") self.CronoOfflineReader = api;
  if (typeof document !== "undefined" && typeof indexedDB !== "undefined") {
    var root = document.getElementById("offline-data");
    if (root)
      load(indexedDB, function (snapshot) {
        var now = Date.now();
        var shown = render(document, root, snapshot, now);
        if (shown) {
          try {
            queueOpened(window.localStorage, snapshot.syncedAt, now);
          } catch (e) {
            /* storage blocked */
          }
        }
        // Expired or unreadable: remove the database instead of keeping it around.
        if (!shown && snapshot) indexedDB.deleteDatabase(DB);
      });
  }
})();
