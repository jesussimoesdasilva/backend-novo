const grupoService = require("../services/grupo.service");

// ===== CHAT DO DEPARTAMENTO =====
async function listarMensagensDepto(req, res) {
  try {
    res.json(await grupoService.obterMensagensDepto(req.params.deptoId));
  } catch (err) { res.status(500).json({ message: err.message }); }
}

async function enviarMensagemDepto(req, res) {
  try {
    const { deptoId } = req.params;
    const { membroId, texto } = req.body;
    const pertence = await grupoService.verificarMembroDoDepto(membroId, deptoId);
    if (!pertence) return res.status(403).json({ message: "Acesso restrito aos membros deste departamento." });
    res.status(201).json(await grupoService.criarMensagemDepto(membroId, deptoId, texto));
  } catch (err) { res.status(500).json({ message: err.message }); }
}

// ===== CHAT DO SECTOR =====
async function listarMensagensSector(req, res) {
  try {
    res.json(await grupoService.obterMensagensSector(req.params.sectorId));
  } catch (err) { res.status(500).json({ message: err.message }); }
}

async function enviarMensagemSector(req, res) {
  try {
    const { sectorId } = req.params;
    const { membroId, texto } = req.body;
    const pertence = await grupoService.verificarMembroDoSector(membroId, sectorId);
    if (!pertence) return res.status(403).json({ message: "Acesso restrito aos membros deste sector." });
    res.status(201).json(await grupoService.criarMensagemSector(membroId, sectorId, texto));
  } catch (err) { res.status(500).json({ message: err.message }); }
}

// ===== MODERAÇÃO E MURAL FIXO =====
async function silenciarMensagem(req, res) {
  try {
    await grupoService.esconderMensagem(req.params.msgId);
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ message: err.message }); }
}

async function editarMensagemGrupo(req, res) {
  try {
    const { texto } = req.body;
    if (!texto || !String(texto).trim()) return res.status(400).json({ message: "Texto obrigatório" });
    res.json(await grupoService.editarMensagemGrupo(req.params.msgId, texto));
  } catch (err) { res.status(500).json({ message: err.message }); }
}

async function apagarMensagemGrupo(req, res) {
  try {
    await grupoService.apagarMensagemGrupo(req.params.msgId);
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ message: err.message }); }
}

// ===== GALERIA DO SECTOR =====
async function listarFotosSector(req, res) {
  try {
    res.json(await grupoService.obterFotosDoSector(req.params.sectorId));
  } catch (err) { res.status(500).json({ message: err.message }); }
}

async function uploadFotoAtividade(req, res) {
  try {
    const { sectorId } = req.params;
    const { legenda, igrejaId, url } = req.body;

    if (!url) return res.status(400).json({ message: "Link da imagem não enviado." });

    const foto = await grupoService.criarFotoAtividade(igrejaId, sectorId, url, legenda);
    res.status(201).json(foto);
  } catch (err) { 
    if (err.message.includes('Limite de')) {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: err.message }); 
  }
}

async function apagarFotoAtividade(req, res) {
  try {
    await grupoService.apagarFotoAtividade(req.params.id);
    res.json({ message: "Foto apagada com sucesso" });
  } catch (err) { res.status(500).json({ message: err.message }); }
}

// ===== GALERIA DO DEPARTAMENTO (NOVO) =====
async function obterFotosDoDepartamento(req, res) {
  try {
    res.json(await grupoService.obterFotosDoDepartamento(req.params.deptoId));
  } catch (err) { res.status(500).json({ message: err.message }); }
}

async function criarFotoDepartamento(req, res) {
  try {
    const { deptoId } = req.params;
    const { legenda, igrejaId, url } = req.body;

    if (!url) return res.status(400).json({ message: "Link da imagem não enviado." });

    const foto = await grupoService.criarFotoDepartamento(igrejaId, deptoId, url, legenda);
    res.status(201).json(foto);
  } catch (err) {
    if (err.message.includes('Limite de')) {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: err.message });
  }
}

async function apagarFotoDepartamento(req, res) {
  try {
    await grupoService.apagarFotoDepartamento(req.params.fotoId);
    res.json({ message: "Foto apagada com sucesso" });
  } catch (err) { res.status(500).json({ message: err.message }); }
}

// ===== EXPORTS =====
module.exports = {
  listarMensagensDepto, enviarMensagemDepto,
  listarMensagensSector, enviarMensagemSector,
  silenciarMensagem, editarMensagemGrupo, apagarMensagemGrupo,
  listarFotosSector, uploadFotoAtividade, apagarFotoAtividade,
  obterFotosDoDepartamento, criarFotoDepartamento, apagarFotoDepartamento
};