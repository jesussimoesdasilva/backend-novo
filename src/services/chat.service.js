const prisma = require("../config/prisma");

async function listContactos(igrejaId, meuId) {
  const idIgreja = Number(igrejaId);
  const idMeu = Number(meuId);
  if (!idIgreja || isNaN(idIgreja)) return [];

  const whereMembros = { igrejaId: idIgreja };
  if (idMeu && !isNaN(idMeu)) {
    whereMembros.id = { not: idMeu };
  }

  const membros = await prisma.membro.findMany({
    where: whereMembros,
    select: { 
      id: true, 
      nome: true, 
      foto: true, 
      cargo: true,
      ultimaAtividade: true
    }
  });

  const ultimasMensagens = (idMeu && !isNaN(idMeu))
    ? await prisma.mensagem.groupBy({
        by: ['deId'],
        where: {
          igrejaId: idIgreja,
          OR: [{ deId: idMeu }, { paraId: idMeu }]
        },
        _max: { criadoEm: true }
      })
    : [];

  const agora = Date.now();
  const TEMPO_ONLINE = 60 * 1000;

  return membros.map(m => {
    const ultima = ultimasMensagens.find(u => u.deId === m.id);
    const isOnline = m.ultimaAtividade 
      ? (agora - new Date(m.ultimaAtividade).getTime()) < TEMPO_ONLINE 
      : false;

    return {
      id: m.id,
      nome: m.nome,
      foto: m.foto,
      cargo: m.cargo,
      isOnline,
      ultimaMensagem: ultima ? ultima._max.criadoEm : null
    };
  });
}

async function listMensagens(deId, paraId) {
  return await prisma.mensagem.findMany({
    where: {
      OR: [
        { deId: Number(deId), paraId: Number(paraId) },
        { deId: Number(paraId), paraId: Number(deId) }
      ]
    },
    orderBy: { criadoEm: 'asc' },
    include: {
      de: { select: { id: true, nome: true, foto: true } }
    }
  });
}

async function createMensagem(igrejaId, deId, paraId, texto) {
  return await prisma.mensagem.create({
    data: {
      igrejaId: Number(igrejaId),
      deId: Number(deId),
      paraId: Number(paraId),
      texto: texto
    },
    include: {
      de: { select: { id: true, nome: true, foto: true } }
    }
  });
}

async function marcarLidas(deId, paraId) {
  return await prisma.mensagem.updateMany({
    where: {
      deId: Number(paraId),
      paraId: Number(deId),
      lida: false
    },
    data: { lida: true }
  });
}

async function contarNaoLidas(igrejaId, meuId) {
  if (!meuId || isNaN(Number(meuId))) return 0;
  return await prisma.mensagem.count({
    where: {
      igrejaId: Number(igrejaId),
      paraId: Number(meuId),
      lida: false
    }
  });
}

async function contarNaoLidasPorContacto(igrejaId, meuId) {
  if (!meuId || isNaN(Number(meuId))) return [];
  const mensagens = await prisma.mensagem.findMany({
    where: {
      igrejaId: Number(igrejaId),
      paraId: Number(meuId),
      lida: false
    },
    select: { deId: true }
  });

  const contagem = {};
  mensagens.forEach(m => {
    contagem[m.deId] = (contagem[m.deId] || 0) + 1;
  });

  return Object.keys(contagem).map(deId => ({
    deId: Number(deId),
    count: contagem[deId]
  }));
}

async function registarAtividadeChat(membroId) {
  const id = Number(membroId);
  if (!id || isNaN(id)) return;
  try {
    await prisma.membro.update({
      where: { id },
      data: { ultimaAtividade: new Date() }
    });
  } catch (e) {}
}

module.exports = { 
  listContactos, 
  listMensagens, 
  createMensagem, 
  marcarLidas, 
  contarNaoLidas,
  contarNaoLidasPorContacto,
  registarAtividadeChat 
};