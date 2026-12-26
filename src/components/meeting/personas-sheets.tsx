import type { AnsweredMeeting } from "@/components/confirmations/answer-detail";
import { meetingDayLabel } from "@/lib/staffing/assign-list";
import type { PositionsBoard } from "@/lib/staffing/board";
import type { TeamCoordination } from "@/lib/staffing/coordination";
import {
  postLabel,
  type PersonPlaces,
  type Place,
} from "@/lib/staffing/people-places";
import { ActivityReplace } from "./activity-replace";
import { PersonSheet, adjustKey, assignKey } from "./person-sheet";
import { PositionAdjust, PositionHistory } from "./position-forms";
import { PositionAssign } from "./positions-assign";
import { ReleasePosition } from "./release-position";
import type { Sheet } from "./sheet-host";

/** The sheet that replaces whoever holds a place, or nothing without permission. */
export function replaceKey(
  board: PositionsBoard | null,
  place: Pick<Place, "post" | "block">,
) {
  if (!board || board.view.closed) return undefined;
  if (place.block) return `actividad:${place.block.id}`;
  if (place.post && place.post.team.canAssign !== false)
    return assignKey(place.post.position);
  return undefined;
}

/**
 * What the person learns when taken off a post. A draft tells nobody, and who
 * already said «no puede» or whose account is suspended gets no notice either.
 */
export function releaseNote(
  board: Pick<PositionsBoard, "withoutAccount" | "accountBlocked">,
  teamId: string,
  assignment: { personId: string; personName: string; status: string },
  published: boolean,
) {
  if (
    !published ||
    assignment.status === "unavailable" ||
    board.accountBlocked(assignment.personId)
  )
    return "";
  const name = assignment.personName.split(" ")[0];
  return board.withoutAccount(teamId).has(assignment.personId)
    ? `${name} no tiene cuenta: avisale vos.`
    : `Le avisamos a ${name} que ya no está.`;
}

/** «Quitar del puesto»: the same people who may replace in that post. */
function releaseRow(
  id: string,
  board: PositionsBoard | null,
  place: Place,
  published: boolean,
) {
  const assignment = place.post?.position.assignment;
  if (!board || !place.post || !assignment || !replaceKey(board, place))
    return null;
  const { team, position } = place.post;
  return (
    <ReleasePosition
      meetingId={id}
      version={board.view.version}
      positionId={position.id}
      assignment={assignment}
      title={place.title}
      note={releaseNote(board, team.id, assignment, published)}
    />
  );
}

/** Every sheet the Personas screen can open, by key. */
export function personasSheets({
  id,
  board,
  people,
  asking,
  published,
  coordination,
  meeting,
}: {
  id: string;
  /** Named when somebody answers for another person. */
  meeting?: AnsweredMeeting;
  board: PositionsBoard | null;
  people: PersonPlaces[];
  asking?: Map<string, string>;
  published: boolean;
  coordination: Map<string, TeamCoordination>;
}) {
  const sheets: Record<string, Sheet> = {};
  const closed = board?.view.closed ?? false;
  for (const person of people)
    sheets[`persona:${person.id}`] = {
      title: person.name,
      subtitle:
        [
          ...new Set(person.places.flatMap((place) => place.teamName ?? [])),
        ].join(" · ") || undefined,
      body: (
        <PersonSheet
          meetingId={id}
          person={person}
          closed={closed}
          asking={asking}
          canReplace={(place) => replaceKey(board, place)}
          release={(place) => releaseRow(id, board, place, published)}
          meeting={meeting}
        />
      ),
    };
  if (!board) return sheets;
  const day = board.day ? ` · ${meetingDayLabel(board.day)}` : "";
  for (const team of board.view.teams)
    for (const position of team.positions) {
      const title = postLabel(team, position);
      if (position.history.length)
        sheets[`historial:${position.id}`] = {
          title,
          subtitle: "Historial de personas",
          label: `Historial de personas · ${title}`,
          body: <PositionHistory position={position} />,
        };
      if (closed) continue;
      if (team.canAssign !== false)
        sheets[assignKey(position)] = {
          title,
          subtitle: `${team.name}${day}`,
          label: `${position.assignment ? "Reemplazar" : "Asignar"} · ${title}`,
          body: (
            <PositionAssign
              id={id}
              board={board}
              team={team}
              position={position}
              back="personas"
              published={published}
              coordination={coordination.get(team.id)}
            />
          ),
        };
      if (team.configure)
        sheets[adjustKey(position)] = {
          title,
          subtitle: "Ajustar puesto",
          label: `Ajustar puesto · ${title}`,
          body: (
            <PositionAdjust
              id={id}
              view={board.view}
              position={position}
              back="personas"
            />
          ),
        };
    }
  if (!closed)
    for (const person of people)
      for (const { block, title } of person.places)
        if (block)
          sheets[`actividad:${block.id}`] = {
            title,
            subtitle: `En lugar de ${person.name}`,
            label: `Reemplazar · ${title}`,
            body: (
              <ActivityReplace
                id={id}
                board={board}
                assignment={block}
                back="personas"
              />
            ),
          };
  return sheets;
}
