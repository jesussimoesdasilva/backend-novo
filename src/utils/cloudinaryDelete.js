const cloudinary = require("../config/cloudinary");

function extrairInfoCloudinary(url) {
  if (!url || typeof url !== "string" || !url.includes("/upload/")) return null;
  try {
    const match = url.match(/\/(image|video|raw)\/upload\/(?:v\d+\/)?(.+)$/);
    if (!match) return null;
    const resourceType = match[1];
    let publicId = match[2];
    if (resourceType !== "raw") {
      publicId = publicId.replace(/\.[^/.]+$/, "");
    }
    return { publicId, resourceType };
  } catch (e) {
    return null;
  }
}

async function apagarNoCloudinary(url) {
  const info = extrairInfoCloudinary(url);
  if (!info) return;
  try {
    await cloudinary.uploader.destroy(info.publicId, { resource_type: info.resourceType });
  } catch (err) {
    console.error("Erro ao apagar no Cloudinary:", err.message);
  }
}

async function apagarVariosNoCloudinary(urls) {
  if (!Array.isArray(urls)) return;
  for (const u of urls) {
    if (u) await apagarNoCloudinary(u);
  }
}

module.exports = { apagarNoCloudinary, apagarVariosNoCloudinary };
