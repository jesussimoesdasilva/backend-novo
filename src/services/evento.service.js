const prisma = require("../config/prisma");
const cloudinary = require("../config/cloudinary");

async function listEventos(igrejaId) {
  return await prisma.evento.findMany({
    where: { igrejaId: Number(igrejaId) },
    orderBy: { startsAt: "asc" },
  });
}

async function createEvento(igrejaId, data) {
  return await prisma.evento.create({
    data: {
      igrejaId: Number(igrejaId),
      title: data.title,
      description: data.description || null,
      local: data.local || null,
      imagem: data.imagem || null,
      startsAt: new Date(data.startsAt),
    },
  });
}

async function updateEvento(id, data) {
  return await prisma.evento.update({
    where: { id: Number(id) },
    data: {
      title: data.title,
      description: data.description,
      local: data.local,
      imagem: data.imagem,
      startsAt: new Date(data.startsAt),
    },
  });
}

async function deleteEvento(id) {
  const { apagarVariosNoCloudinary } = require("../utils/cloudinaryDelete");
  const evento = await prisma.evento.findUnique({ where: { id: Number(id) } });
  if (!evento) throw new Error("Evento não encontrado");

  const docPart = String(evento.description || "").split("||DOC:")[1];
  await apagarVariosNoCloudinary([evento.imagem, docPart ? docPart.trim() : null]);

  return await prisma.evento.delete({ where: { id: Number(id) } });
}

module.exports = { listEventos, createEvento, updateEvento, deleteEvento };