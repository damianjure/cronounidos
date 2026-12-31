import { createElement as h, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/app/(interno)/disponibilidad/actions", () => ({
  saveDayAnswers: vi.fn(),
}));
import { DayAnswers } from "@/components/availability/day-answers";
import { DayAnswersMonth } from "@/components/availability/day-answers-month";

const props = {
  personId: "00000000-0000-4000-8000-0000000000b1",
  mine: true,
  embedded: true,
  from: "2027-01-01",
  last: "2027-12-31",
  days: ["2027-01-03", "2027-01-10", "2027-01-17"],
  answers: { "2027-01-03": "yes", "2027-01-17": "no" } as const,
  locked: [],
  trips: [],
  children: null,
};
const render = (extra: object = {}) =>
  renderToStaticMarkup(h(DayAnswers, { ...props, ...extra }));
const marked = (html: string) =>
  [...html.matchAll(/data-day="([^"]+)"(?: data-answer="(\w+)")?/g)].map(
    (m) => `${m[1]}:${m[2] ?? "-"}`,
  );

describe("the month calendar of «¿Qué domingos podés?»", () => {
  it("leaves the list as it was when nobody asks for it", () => {
    expect(render()).toMatchInlineSnapshot(
      `"<div class="day-answers"><form action="javascript:throw new Error(&#x27;React form unexpectedly submitted.&#x27;)"><input type="hidden" name="personId" value="00000000-0000-4000-8000-0000000000b1"/><input type="hidden" name="volver" value="mi-servicio"/><p class="day-answers-how" id="_R_0H1_-how"><span><i data-answer="yes" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-check" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg></i>1 toque: puedo</span><span><i data-answer="no" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></i>2 toques: no puedo</span></p><div class="panel day-answers-list"><div role="group" aria-labelledby="_R_0H1_-2027-01" aria-describedby="_R_0H1_-how"><div class="day-answers-head"><strong id="_R_0H1_-2027-01">Enero de 2027</strong><button type="button" aria-describedby="_R_0H1_-2027-01">Puedo todos</button></div><div class="day-answers-days"><button type="button" data-day="2027-01-03" data-answer="yes" aria-label="domingo, 3 de enero: puedo"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-check" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>3</button><button type="button" data-day="2027-01-10" aria-label="domingo, 10 de enero: sin avisar">10</button><button type="button" data-day="2027-01-17" data-answer="no" aria-label="domingo, 17 de enero: no puedo"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>17</button></div></div></div><button class="button button-primary" type="submit" data-idle="" aria-disabled="true"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-check" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg> Avisado</button><p class="sr-only" role="status"></p></form><div class="panel day-answers-more"><details><summary>Otro día</summary><div class="day-answers-other"><label class="field">Fecha<input type="date" min="2027-01-01" max="2027-12-31" value=""/></label><button type="button" class="button button-outline">Sumar a la lista</button></div></details><details class="day-answers-trip"><summary>Vacaciones o viaje</summary></details></div></div><script>addEventListener("submit",function(a){if(!a.defaultPrevented){var b=a.target,d=a.submitter,c=b.action,e=d;if(d){var f=d.getAttribute("formAction");null!=f&&(c=f,e=null)}"javascript:throw new Error('React form unexpectedly submitted.')"===c&&(a.preventDefault(),a=new FormData(b,e),c=b.ownerDocument||b,(c.$$reactFormReplay=c.$$reactFormReplay||[]).push(b,d,a))}});</script>"`,
    );
  });
  it("marks the same days with the same answers", () => {
    expect(marked(render({ grid: true }))).toEqual(marked(render()));
  });
  it("names every meeting day with its state, not only with colour", () => {
    const html = render({ grid: true, due: ["2027-01-10"] });
    expect(html).toContain("domingo, 3 de enero: puedo");
    expect(html).toContain("domingo, 10 de enero: te toca, sin responder");
    expect(html).toContain("domingo, 17 de enero: no puedo");
    expect(html.match(/data-day=/g)).toHaveLength(3);
    expect(html).toContain("Falta decir");
    expect(html).toContain("Guardar");
  });
  it("hands the tapped day to the same tap the list uses", () => {
    const onTap = vi.fn();
    const tree = DayAnswersMonth({
      month: "2027-01",
      id: "m",
      days: ["2027-01-03"],
      stateOf: () => null,
      labelOf: (day) => day,
      onTap,
    });
    const find = (node: unknown): ReactElement | undefined => {
      if (Array.isArray(node)) return node.map(find).find(Boolean);
      const element = node as ReactElement<{
        "data-day"?: string;
        children?: unknown;
      }>;
      if (!element?.props) return undefined;
      return element.props["data-day"] ? element : find(element.props.children);
    };
    (find(tree) as ReactElement<{ onClick: () => void }>).props.onClick();
    expect(onTap).toHaveBeenCalledWith("2027-01-03");
  });
});
