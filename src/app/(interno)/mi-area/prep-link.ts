/** The preparation row a team gets in «Equipo»: Música its Setlist, Multimedia its Material. */
export function preparationLink(areaKey: string | null, meeting: string) {
  if (areaKey === "music")
    return { title: "Setlist", href: `/repertorio/${meeting}` };
  if (areaKey === "multimedia")
    return { title: "Material", href: `/material/${meeting}` };
  return null;
}
