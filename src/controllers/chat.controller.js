const service = require("../services/chat.service");

async function listContactos(req, res, next) {
  try {
    const { igrejaId } = req.params;
    const { meuId, comNaoLidas } = req.query;

    if (meuId) await service.registarAtividadeChat(meuId);
    
    const contactos = await service.listContactos(igrejaId, meuId);
    
    if (comNaoLidas === 'true') {
      const contagem = await service.contarNaoLidasPorContacto(igrejaId, meuId);
      contactos.forEach(c => {
        c.naoLidas = contagem.find(x => x.deId === c.id)?.count || 0;
      });
    } else {
      contactos.forEach(c => { c.naoLidas = 0; });
    }

    contactos.sort((a, b) => {
      const temSMS_A = a.naoLidas > 0;
      const temSMS_B = b.naoLidas > 0;

      const grupoA = temSMS_A ? (a.isOnline ? 0 : 1) : (a.isOnline ? 2 : 3);
      const grupoB = temSMS_B ? (b.isOnline ? 0 : 1) : (b.isOnline ? 2 : 3);

      if (grupoA !== grupoB) return grupoA - grupoB;

      if (temSMS_A) {
        if (a.naoLidas !== b.naoLidas) return b.naoLidas - a.naoLidas;
      }
      return a.nome.localeCompare(b.nome);
    });
    
    res.json(contactos);
  } catch (err) { next(err); }
}

async function listMensagens(req, res, next) {
  try { 
    const { deId, paraId } = req.query;
    if (deId) await service.registarAtividadeChat(deId);
    res.json(await service.listMensagens(deId, paraId)); 
  } catch (err) { next(err); }
}

async function enviar(req, res, next) {
  try {
    const { deId, paraId, texto } = req.body;
    if (!deId || !paraId || !texto) return res.status(400).json({ error: true, message: "Dados incompletos" });
    await service.registarAtividadeChat(deId);
    res.status(201).json(await service.createMensagem(req.params.igrejaId, deId, paraId, texto));
  } catch (err) { next(err); }
}

async function marcarLidas(req, res, next) {
  try {
    const { deId, paraId } = req.body;
    if (deId) await service.registarAtividadeChat(deId);
    await service.marcarLidas(deId, paraId);
    res.json({ ok: true });
  } catch (err) { next(err); }
}

async function contarNaoLidas(req, res, next) {
  try { 
    if (req.query.meuId) await service.registarAtividadeChat(req.query.meuId);
    res.json({ count: await service.contarNaoLidas(req.params.igrejaId, req.query.meuId) }); 
  } catch (err) { next(err); }
}

module.exports = { listContactos, listMensagens, enviar, marcarLidas, contarNaoLidas };