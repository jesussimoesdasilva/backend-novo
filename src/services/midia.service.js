const prisma = require("../config/prisma");
const { apagarNoCloudinary } = require("../utils/cloudinaryDelete");

async function listarMidias(igrejaId) {
  return await prisma.midia.findMany({
    where: { igrejaId: Number(igrejaId) },
    orderBy: { criadoEm: 'desc' }
  });
}

async function criarMidia(igrejaId, titulo, tipo, url, isArquivo) {
  return await prisma.midia.create({
    data: {
      igrejaId: Number(igrejaId),
      titulo,
      tipo,
      url,
      isArquivo
    }
  });
}

async function deletarMidia(id) {
  const midia = await prisma.midia.findUnique({ where: { id: Number(id) } });
  if (!midia) throw new Error("Mídia não encontrada");

  if (midia.url && midia.url.includes("/upload/")) {
    await apagarNoCloudinary(midia.url);
  }

  return await prisma.midia.delete({ where: { id: Number(id) } });
}

module.exports = { listarMidias, criarMidia, deletarMidia, deleteMidia: deletarMidia };
