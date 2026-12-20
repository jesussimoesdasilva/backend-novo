const prisma = require("../config/prisma");
const service = require("../services/oferta.service");
const PDFDocument = require('pdfkit');
const https = require('https');
const { registarAuditoria } = require("../middlewares/auditoria");

async function list(req, res, next) {
  try { res.json(await service.listOfertas(req.params.igrejaId)); } catch (err) { next(err); }
}
async function create(req, res, next) {
  try {
    const { finalidade, valor, metodo } = req.body;
    
    if (!finalidade || !valor) {
      return res.status(400).json({ error: true, message: "Finalidade e valor são obrigatórios" });
    }
    if (finalidade !== 'SAIDA' && !metodo) {
      return res.status(400).json({ error: true, message: "Método é obrigatório para ofertas/dízimos" });
    }

    const comprovativoUrl = req.body.comprovativoUrl || null;

    const oferta = await service.createOferta(req.params.igrejaId, {
      ...req.body,
      comprovativoUrl
    });

    const acaoTxt = oferta.finalidade === 'SAIDA'
      ? 'Saída / Despesa Registada'
      : (req.body.presencial ? 'Entrada Presencial (Tesouraria)' : 'Nova Contribuição Registada');
    await registarAuditoria({
      igrejaId: req.params.igrejaId,
      modulo: "TESOURARIA",
      acao: acaoTxt,
      detalhes: `${oferta.finalidade} (${oferta.codigo}) — ${Number(oferta.valor || 0).toLocaleString('pt-AO')} Kz (${oferta.nomeDoador || 'Geral'})`,
      responsavel: "Tesouraria"
    });
    
    res.status(201).json({ message: "Registo efetuado", oferta });
  } catch (err) { 
    console.error("ERRO AO CRIAR:", err);
    next(err); 
  }
}

async function consultar(req, res, next) {
  try {
    const oferta = await service.consultarOferta(req.params.codigo, req.params.igrejaId);
    if (!oferta) return res.status(404).json({ error: true, message: "Oferta não encontrada. Verifique o código." });
    res.json(oferta);
  } catch (err) { next(err); }
}

async function preValidar(req, res, next) {
  try {
    const oferta = await service.preValidarOferta(req.params.id);
    await registarAuditoria({
      igrejaId: oferta.igrejaId,
      modulo: "TESOURARIA",
      acao: "Dízimo Pré-Validado",
      detalhes: `${oferta.codigo} (${oferta.nomeDoador || 'Membro'}) — ${Number(oferta.valor || 0).toLocaleString('pt-AO')} Kz`,
      responsavel: "Subadmin / Tesouraria"
    });
    res.json(oferta);
  } catch (err) { next(err); }
}

async function validar(req, res, next) {
  try {
    const oferta = await service.validarOferta(req.params.id);
    await registarAuditoria({
      igrejaId: oferta.igrejaId,
      modulo: "TESOURARIA",
      acao: "Entrada Financeira Validada",
      detalhes: `${oferta.finalidade} (${oferta.codigo}) — ${Number(oferta.valor || 0).toLocaleString('pt-AO')} Kz`,
      responsavel: "Pastor / Padre"
    });
    res.json(oferta);
  } catch (err) { next(err); }
}

async function negar(req, res, next) {
  try {
    const oferta = await service.negarOferta(req.params.id);
    await registarAuditoria({
      igrejaId: oferta.igrejaId,
      modulo: "TESOURARIA",
      acao: "Registo Financeiro Negado",
      detalhes: `${oferta.finalidade} (${oferta.codigo}) — ${Number(oferta.valor || 0).toLocaleString('pt-AO')} Kz`,
      responsavel: "Liderança / Tesouraria"
    });
    res.json(oferta);
  } catch (err) { next(err); }
}

async function estatisticas(req, res, next) {
  try { res.json(await service.getEstatisticas(req.params.igrejaId)); } catch (err) { next(err); }
}

async function relatorioDizimistas(req, res, next) {
  try {
    const { mes, ano } = req.query;
    res.json(await service.getRelatorioDizimistas(req.params.igrejaId, mes, ano));
  } catch (err) { next(err); }
}

// ===== FUNÇÃO NOVA: O MEU DÍZIMO (HISTÓRICO ANUAL) =====
async function meusDizimos(req, res, next) {
  try {
    const { membroId } = req.params;
    const { ano } = req.query;
    const resultado = await service.meusDizimos(membroId, Number(ano));
    res.json(resultado);
  } catch (err) { next(err); }
}

async function gerarComprovativoPDF(req, res) {
  try {
    const { igrejaId, codigo } = req.params;
    const oferta = await prisma.oferta.findFirst({
      where: { codigo, igrejaId: Number(igrejaId) },
      include: { igreja: true, membro: true }
    });
    if (!oferta) return res.status(404).json({ message: "Oferta não encontrada" });

    const doc = new PDFDocument({ margin: 50 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="comprovativo-${codigo}.pdf"`);
    doc.pipe(res);

    doc.fontSize(20).fillColor('#020617').text(oferta.igreja.nome, { align: 'center' });
    doc.fontSize(12).fillColor('#64748b').text('Comprovativo Oficial de Oferta', { align: 'center' });
    doc.moveDown(2);
    doc.moveTo(50, doc.y).lineTo(550, doc.y).strokeColor('#facc15').lineWidth(2).stroke();
    doc.moveDown(1);

    doc.fontSize(14).fillColor('#020617').text('Detalhes da Oferta', { underline: true });
    doc.moveDown(1);
    doc.fontSize(12).fillColor('#334155');
    doc.text(`Código: ${oferta.codigo}`);
    doc.text(`Valor: ${oferta.valor.toLocaleString('pt-AO')} Kz`);
    doc.text(`Finalidade: ${oferta.finalidade}`);
    doc.text(`Método: ${oferta.metodo || 'Não especificado'}`);
    doc.text(`Doador: ${oferta.membro ? oferta.membro.nome : (oferta.nomeDoador || 'Anónimo')}`);
    doc.text(`Data: ${new Date(oferta.criadoEm).toLocaleDateString('pt-PT')}`);
    doc.moveDown(2);
    doc.fontSize(14).fillColor('#020617').text('Obrigado pela sua fidelidade!', { align: 'center' });
    doc.moveDown(1);
    doc.fontSize(10).fillColor('#64748b').text('Este comprovativo foi gerado automaticamente pelo Sistema de Gestão Eclesiástica.', { align: 'center' });
    doc.moveDown(2);
    doc.moveTo(50, doc.y).lineTo(550, doc.y).strokeColor('#facc15').lineWidth(1).stroke();
    doc.end();
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

async function zerarFinancas(req, res) {
  try {
    const igrejaId = Number(req.params.igrejaId);
    const resultado = await prisma.oferta.deleteMany({ where: { igrejaId } });
    res.json({ message: `Finanças zeradas. ${resultado.count} registos apagados.` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

async function gerarPDFMembros(req, res) {
  try {
    const igrejaId = Number(req.params.igrejaId);
    const igreja = await prisma.igreja.findUnique({ where: { id: igrejaId } });
    const membros = await prisma.membro.findMany({ where: { igrejaId }, orderBy: { nome: 'asc' } });

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="relatorio-membros-${igreja.slug}.pdf"`);
    doc.pipe(res);

    if (igreja.logoUrl) {
      await new Promise((resolve) => {
        https.get(igreja.logoUrl, (response) => {
          const data = [];
          response.on('data', (chunk) => data.push(chunk));
          response.on('end', () => {
            const buffer = Buffer.concat(data);
            doc.image(buffer, 40, 40, { width: 60 });
            resolve();
          });
        }).on('error', () => resolve());
      });
    }

    doc.fontSize(20).fillColor('#020617').text(igreja.nome, { align: 'center' });
    doc.fontSize(12).fillColor('#64748b').text('Relatório Oficial de Membros', { align: 'center' });
    doc.moveDown(1);
    doc.moveTo(40, doc.y).lineTo(555, doc.y).strokeColor('#facc15').lineWidth(2).stroke();
    doc.moveDown(1);

    doc.fontSize(10).fillColor('#94a3b8').text(`Emitido em: ${new Date().toLocaleString('pt-PT')}`, { align: 'right' });
    doc.moveDown(1);

    const tableTop = doc.y;
    doc.rect(40, tableTop, 515, 20).fill('#020617');
    doc.fillColor('#ffffff').fontSize(10).text('Nome', 45, tableTop + 5);
    doc.text('Email', 250, tableTop + 5);
    doc.text('Telefone', 400, tableTop + 5);
    doc.text('Cargo', 505, tableTop + 5);

    let y = tableTop + 25;
    doc.fillColor('#000000');

    membros.forEach((m, i) => {
      if (i % 2 === 0) { doc.rect(40, y - 3, 515, 20).fill('#f8fafc'); doc.fillColor('#000000'); }
      doc.fontSize(9).text(m.nome, 45, y, { width: 200 });
      doc.text(m.email || '-', 250, y, { width: 140 });
      doc.text(m.telefone || '-', 400, y, { width: 90 });
      doc.text(m.cargo || 'Membro', 505, y, { width: 50 });
      y += 22;
      if (y > 750) { doc.addPage(); y = 40; }
    });

    // ===== ASSINATURA =====
    const isCatolica = igreja.isCatolica;
    const tituloAssinatura = isCatolica ? 'O Padre' : 'O Pastor';
    const tituloCargo = isCatolica ? 'Padre' : 'Pastor';
    
    const pastor = await prisma.pastor.findFirst({ where: { igrejaId } });
    const footerY = 680;
    const centroX = 40 + (515 / 2);
    
    doc.fillColor('#020617').font('Helvetica-Bold').fontSize(11);
    doc.text(tituloAssinatura, centroX - 30, footerY);
    doc.moveTo(centroX - 100, footerY + 20).lineTo(centroX + 100, footerY + 20).stroke('#020617');
    doc.font('Helvetica-Bold').fontSize(11).text(pastor ? pastor.nome : 'Nome do ' + tituloCargo, centroX - 100, footerY + 25, { width: 200, align: 'center' });
    doc.font('Helvetica').fontSize(9).fillColor('#64748b').text(pastor ? (pastor.cargo || tituloCargo) : tituloCargo, centroX - 100, footerY + 40, { width: 200, align: 'center' });

    doc.end();
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

async function gerarPDFDepartamentos(req, res) {
  try {
    const igrejaId = Number(req.params.igrejaId);
    const igreja = await prisma.igreja.findUnique({ where: { id: igrejaId } });
    const deptos = await prisma.departamento.findMany({
      where: { igrejaId },
      include: { lider: true, _count: { select: { membros: true, sectores: true } } },
      orderBy: { nome: 'asc' }
    });

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="relatorio-departamentos-${igreja.slug}.pdf"`);
    doc.pipe(res);

    if (igreja.logoUrl) {
      await new Promise((resolve) => {
        https.get(igreja.logoUrl, (response) => {
          const data = [];
          response.on('data', (chunk) => data.push(chunk));
          response.on('end', () => {
            const buffer = Buffer.concat(data);
            doc.image(buffer, 40, 40, { width: 60 });
            resolve();
          });
        }).on('error', () => resolve());
      });
    }

    doc.fontSize(20).fillColor('#020617').text(igreja.nome, { align: 'center' });
    doc.fontSize(12).fillColor('#64748b').text('Relatório Oficial de Departamentos', { align: 'center' });
    doc.moveDown(1);
    doc.moveTo(40, doc.y).lineTo(555, doc.y).strokeColor('#facc15').lineWidth(2).stroke();
    doc.moveDown(1);

    doc.fontSize(10).fillColor('#94a3b8').text(`Emitido em: ${new Date().toLocaleString('pt-PT')}`, { align: 'right' });
    doc.moveDown(1);

    const tableTop = doc.y;
    doc.rect(40, tableTop, 515, 20).fill('#020617');
    doc.fillColor('#ffffff').fontSize(10).text('Departamento', 45, tableTop + 5);
    doc.text('Líder', 250, tableTop + 5);
    doc.text('Nº Sectores', 380, tableTop + 5);
    doc.text('Nº Membros', 480, tableTop + 5);

    let y = tableTop + 25;
    doc.fillColor('#000000');

    deptos.forEach((d, i) => {
      if (i % 2 === 0) { doc.rect(40, y - 3, 515, 20).fill('#f8fafc'); doc.fillColor('#000000'); }
      doc.fontSize(9).text(d.nome, 45, y, { width: 200 });
      doc.text(d.lider ? d.lider.nome : 'A definir', 250, y, { width: 120 });
      doc.text(String(d._count?.sectores || 0), 380, y, { width: 80 });
      doc.text(String(d._count?.membros || 0), 480, y, { width: 70 });
      y += 22;
      if (y > 750) { doc.addPage(); y = 40; }
    });

    // ===== ASSINATURA =====
    const isCatolica = igreja.isCatolica;
    const tituloAssinatura = isCatolica ? 'O Padre' : 'O Pastor';
    const tituloCargo = isCatolica ? 'Padre' : 'Pastor';
    
    const pastor = await prisma.pastor.findFirst({ where: { igrejaId } });
    const footerY = 680;
    const centroX = 40 + (515 / 2);
    
    doc.fillColor('#020617').font('Helvetica-Bold').fontSize(11);
    doc.text(tituloAssinatura, centroX - 30, footerY);
    doc.moveTo(centroX - 100, footerY + 20).lineTo(centroX + 100, footerY + 20).stroke('#020617');
    doc.font('Helvetica-Bold').fontSize(11).text(pastor ? pastor.nome : 'Nome do ' + tituloCargo, centroX - 100, footerY + 25, { width: 200, align: 'center' });
    doc.font('Helvetica').fontSize(9).fillColor('#64748b').text(pastor ? (pastor.cargo || tituloCargo) : tituloCargo, centroX - 100, footerY + 40, { width: 200, align: 'center' });

    doc.end();
  } catch (err) { res.status(500).json({ message: err.message }); }
}

async function gerarPDFSectores(req, res) {
  try {
    const igrejaId = Number(req.params.igrejaId);
    const igreja = await prisma.igreja.findUnique({ where: { id: igrejaId } });
    const deptos = await prisma.departamento.findMany({
      where: { igrejaId },
      include: { sectores: { include: { lider: true, _count: { select: { membros: true } } } } },
      orderBy: { nome: 'asc' }
    });

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="relatorio-sectores-${igreja.slug}.pdf"`);
    doc.pipe(res);

    if (igreja.logoUrl) {
      await new Promise((resolve) => {
        https.get(igreja.logoUrl, (response) => {
          const data = [];
          response.on('data', (chunk) => data.push(chunk));
          response.on('end', () => {
            const buffer = Buffer.concat(data);
            doc.image(buffer, 40, 40, { width: 60 });
            resolve();
          });
        }).on('error', () => resolve());
      });
    }

    doc.fontSize(20).fillColor('#020617').text(igreja.nome, { align: 'center' });
    doc.fontSize(12).fillColor('#64748b').text('Relatório Oficial de Sectores Detalhados', { align: 'center' });
    doc.moveDown(1);
    doc.moveTo(40, doc.y).lineTo(555, doc.y).strokeColor('#facc15').lineWidth(2).stroke();
    doc.moveDown(1);

    doc.fontSize(10).fillColor('#94a3b8').text(`Emitido em: ${new Date().toLocaleString('pt-PT')}`, { align: 'right' });
    doc.moveDown(1);

    const tableTop = doc.y;
    doc.rect(40, tableTop, 515, 20).fill('#020617');
    doc.fillColor('#ffffff').fontSize(10).text('Sector', 45, tableTop + 5);
    doc.text('Departamento', 200, tableTop + 5);
    doc.text('Líder', 350, tableTop + 5);
    doc.text('Nº Membros', 470, tableTop + 5);

    let y = tableTop + 25;
    doc.fillColor('#000000');

    deptos.forEach(d => {
      if (!d.sectores || d.sectores.length === 0) return;
      d.sectores.forEach((s, i) => {
        if (i % 2 === 0) { doc.rect(40, y - 3, 515, 20).fill('#f8fafc'); doc.fillColor('#000000'); }
        doc.fontSize(9).text(s.nome, 45, y, { width: 150 });
        doc.text(d.nome, 200, y, { width: 140 });
        doc.text(s.lider ? s.lider.nome : 'A definir', 350, y, { width: 110 });
        doc.text(String(s._count?.membros || 0), 470, y, { width: 80 });
        y += 22;
        if (y > 750) { doc.addPage(); y = 40; }
      });
    });

    // ===== ASSINATURA =====
    const isCatolica = igreja.isCatolica;
    const tituloAssinatura = isCatolica ? 'O Padre' : 'O Pastor';
    const tituloCargo = isCatolica ? 'Padre' : 'Pastor';
    
    const pastor = await prisma.pastor.findFirst({ where: { igrejaId } });
    const footerY = 680;
    const centroX = 40 + (515 / 2);
    
    doc.fillColor('#020617').font('Helvetica-Bold').fontSize(11);
    doc.text(tituloAssinatura, centroX - 30, footerY);
    doc.moveTo(centroX - 100, footerY + 20).lineTo(centroX + 100, footerY + 20).stroke('#020617');
    doc.font('Helvetica-Bold').fontSize(11).text(pastor ? pastor.nome : 'Nome do ' + tituloCargo, centroX - 100, footerY + 25, { width: 200, align: 'center' });
    doc.font('Helvetica').fontSize(9).fillColor('#64748b').text(pastor ? (pastor.cargo || tituloCargo) : tituloCargo, centroX - 100, footerY + 40, { width: 200, align: 'center' });

    doc.end();
  } catch (err) { res.status(500).json({ message: err.message }); }
}

async function relatorioFidelidade(req, res, next) {
  try {
    const { igrejaId } = req.params;
    const { mes, ano } = req.query;
    res.json(await service.getRelatorioFidelidade(igrejaId, mes, ano));
  } catch (err) { next(err); }
}

async function remove(req, res) {
  try {
    const { apagarNoCloudinary } = require("../utils/cloudinaryDelete");
    const item = await prisma.oferta.findUnique({ where: { id: Number(req.params.id) } });
    if (item && item.comprovativoUrl) await apagarNoCloudinary(item.comprovativoUrl);
    await prisma.oferta.delete({ where: { id: Number(req.params.id) } });
    if (item) {
      await registarAuditoria({
        igrejaId: item.igrejaId,
        modulo: "TESOURARIA",
        acao: "Registo Negado Limpo",
        detalhes: `${item.codigo} (${item.finalidade}) — ${Number(item.valor || 0).toLocaleString('pt-AO')} Kz`,
        responsavel: "Subadmin / Tesouraria"
      });
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

module.exports = { 
  list, create, consultar, preValidar, validar, negar, estatisticas, 
  relatorioDizimistas, meusDizimos, gerarComprovativoPDF, zerarFinancas, 
  gerarPDFMembros, gerarPDFDepartamentos, gerarPDFSectores, relatorioFidelidade, remove  
};