import type { M2Instance } from "@roboto_/wotlk-viewer-core";

// Seven Blackout character models keep the feet separate from the body.
// The standard viewer only selects groups 0–18. Group 20 can also contain
// head details, so select only the submeshes at ground level.
export function includeFeet({ model, materials }: Pick<M2Instance, "model" | "materials">) {
  const { submeshes, batches } = model.skin;
  batches.forEach(({ submeshIndex }, index) => {
    const part = submeshes[submeshIndex];
    if ((part.id === 2001 || part.id === 2002) && part.center[2] < 0.1) {
      materials[index].visible = true;
    }
  });
}
