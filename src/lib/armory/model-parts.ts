import type { AssetManager, M2Instance } from "@roboto_/wotlk-viewer-core";

// Some Blackout character models keep the feet separate from the body.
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

// On Blackout's elf models the death knight glow uses the entire SkinExtra
// atlas on each eye. Override just those two materials, never the shared ears,
// mouth or normal racial eyes (1702), which use small regions of that atlas.
export async function repairEyeGlow(
  { model: { skin, m2 }, materials }: Pick<M2Instance, "model" | "materials">,
  assets: Pick<AssetManager, "loadTexture" | "whiteTexture">,
) {
  const skinExtra = 8;
  const eyes = skin.batches.flatMap((batch, index) => {
    const part = skin.submeshes[batch.submeshIndex];
    const texture = m2.textures[m2.textureLookup[batch.textureComboIndex]];
    return part.id === 1703 && part.vertexCount === 4 && texture?.type === skinExtra && materials[index].visible
      ? [materials[index]] : [];
  });
  if (!eyes.length) return;
  const glow = await assets.loadTexture("character/bloodelf/female/deathknighteyeglow.blp");
  for (const eye of eyes) {
    if (glow === assets.whiteTexture) eye.visible = false;
    else eye.setTexture(0, glow);
  }
}
