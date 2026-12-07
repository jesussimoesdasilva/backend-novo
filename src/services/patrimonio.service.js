const prisma = require("../config/prisma");

// 1. Listar bens da igreja (com dados de quem tem emprestado)
async function listBens(igrejaId) {
  return await prisma.patrimonio.findMany({
    where: { igrejaId: Number(igrejaId) },
    include: {
      emprestadoPara: { select: { id: true, nome: true, telefone: true } }
    },
    orderBy: { criadoEm: "desc" }
  });
}

// 2. Criar novo bem com Código de Tombo automático
async function createBem(igrejaId, data) {
  const igId = Number(igrejaId);
  const qtd = Math.max(1, Number(data.quantidade || 1));
  const valUnit = data.valorUnitario !== undefined && data.valorUnitario !== ""
    ? Number(data.valorUnitario)
    : Number(data.valor || 0) / qtd;
  const valTotal = data.valor !== undefined && data.valor !== ""
    ? Number(data.valor)
    : qtd * valUnit;

  let codigoTombo = (data.codigoTombo || "").trim();
  if (!codigoTombo) {
    const totalAtual = await prisma.patrimonio.count({ where: { igrejaId: igId } });
    const ano = new Date().getFullYear();
    codigoTombo = `TOMBO-${ano}-${String(totalAtual + 1).padStart(4, "0")}`;
  }

  return await prisma.patrimonio.create({
    data: {
      igrejaId: igId,
      codigoTombo,
      nome: data.nome,
      marcaModelo: data.marcaModelo || null,
      categoria: data.categoria,
      quantidade: qtd,
      valorUnitario: valUnit,
      localizacao: data.localizacao,
      valor: valTotal,
      numeroSerie: data.numeroSerie || null,
      dataAquisicao: data.dataAquisicao ? new Date(data.dataAquisicao) : null,
      origemAquisicao: data.origemAquisicao || "Compra da Igreja",
      fornecedorDoador: data.fornecedorDoador || null,
      numeroDocumento: data.numeroDocumento || null,
      garantiaAte: data.garantiaAte ? new Date(data.garantiaAte) : null,
      estado: data.estado || "Bom",
      responsavel: data.responsavel || null,
      observacoes: data.observacoes || null,
      fotoUrl: data.fotoUrl || null,
      status: "ATIVO"
    }
  });
}

// 3. Editar dados do bem
async function updateBem(id, data) {
  const qtd = Math.max(1, Number(data.quantidade || 1));
  const valUnit = data.valorUnitario !== undefined && data.valorUnitario !== ""
    ? Number(data.valorUnitario)
    : Number(data.valor || 0) / qtd;
  const valTotal = data.valor !== undefined && data.valor !== ""
    ? Number(data.valor)
    : qtd * valUnit;

  return await prisma.patrimonio.update({
    where: { id: Number(id) },
    data: {
      codigoTombo: data.codigoTombo || undefined,
      nome: data.nome,
      marcaModelo: data.marcaModelo || null,
      categoria: data.categoria,
      quantidade: qtd,
      valorUnitario: valUnit,
      localizacao: data.localizacao,
      valor: valTotal,
      numeroSerie: data.numeroSerie || null,
      dataAquisicao: data.dataAquisicao ? new Date(data.dataAquisicao) : null,
      origemAquisicao: data.origemAquisicao || "Compra da Igreja",
      fornecedorDoador: data.fornecedorDoador || null,
      numeroDocumento: data.numeroDocumento || null,
      garantiaAte: data.garantiaAte ? new Date(data.garantiaAte) : null,
      estado: data.estado,
      responsavel: data.responsavel || null,
      observacoes: data.observacoes || null,
      fotoUrl: data.fotoUrl !== undefined ? data.fotoUrl : undefined
    }
  });
}

// 3B. Registar Manutenção / Reparação no histórico do bem
async function registarManutencao(id, registo) {
  const bem = await prisma.patrimonio.findUnique({ where: { id: Number(id) } });
  if (!bem) throw new Error("Bem não encontrado.");
  let lista = [];
  try { lista = JSON.parse(bem.historicoManutencao || "[]"); } catch (e) { lista = []; }
  lista.unshift({
    data: registo.data || new Date().toISOString().slice(0, 10),
    tipo: registo.tipo || "Manutenção Preventiva",
    descricao: registo.descricao || "",
    custo: Number(registo.custo || 0),
    tecnico: registo.tecnico || "",
    registadoPor: registo.registadoPor || "Gestor de Património"
  });
  return await prisma.patrimonio.update({
    where: { id: Number(id) },
    data: {
      historicoManutencao: JSON.stringify(lista),
      estado: registo.novoEstado || bem.estado
    }
  });
}

// 4. Registar devolução de bem emprestado
async function devolverBem(id) {
  return await prisma.patrimonio.update({
    where: { id: Number(id) },
    data: {
      status: "ATIVO",
      emprestadoParaId: null,
      dataEmprestimo: null,
      dataDevolucaoPrev: null
    }
  });
}

// 5. Listar apenas membros aptos para empréstimo (com dízimo VALIDADO no mês atual)
async function listMembrosAptosEmprestimo(igrejaId) {
  const hoje = new Date();
  const start = new Date(Date.UTC(hoje.getFullYear(), hoje.getMonth(), 1));
  const end = new Date(Date.UTC(hoje.getFullYear(), hoje.getMonth() + 1, 0, 23, 59, 59));

  const ofertasValidas = await prisma.oferta.findMany({
    where: {
      igrejaId: Number(igrejaId),
      finalidade: "Dízimo",
      status: "VALIDADO",
      criadoEm: { gte: start, lte: end },
      membroId: { not: null }
    },
    select: {
      membro: { select: { id: true, nome: true, telefone: true } }
    }
  });

  const mapa = new Map();
  ofertasValidas.forEach(o => {
    if (o.membro) mapa.set(o.membro.id, o.membro);
  });

  return Array.from(mapa.values());
}

// 6. Criar pedido ao Pastor (MOVIMENTACAO, EMPRESTIMO ou ABATE)
async function criarPedido(igrejaId, data) {
  return await prisma.pedidoPatrimonio.create({
    data: {
      igrejaId: Number(igrejaId),
      patrimonioId: Number(data.patrimonioId),
      tipo: data.tipo,
      solicitadoPor: data.solicitadoPor,
      novaLocalizacao: data.novaLocalizacao || null,
      membroId: data.membroId ? Number(data.membroId) : null,
      dataDevolucaoPrev: data.dataDevolucaoPrev ? new Date(data.dataDevolucaoPrev) : null,
      motivo: data.motivo || null,
      status: "PENDENTE"
    }
  });
}

// 7. Listar pedidos de aprovação
async function listPedidos(igrejaId, status) {
  const where = { igrejaId: Number(igrejaId) };
  if (status) where.status = status;

  return await prisma.pedidoPatrimonio.findMany({
    where,
    include: {
      patrimonio: { select: { id: true, codigoTombo: true, nome: true, localizacao: true, categoria: true, valor: true } },
      membro: { select: { id: true, nome: true, telefone: true } }
    },
    orderBy: { criadoEm: "desc" }
  });
}

// 8. Pastor Aprovar ou Negar Pedido
async function responderPedido(pedidoId, acao, pastorNome) {
  const pedido = await prisma.pedidoPatrimonio.findUnique({
    where: { id: Number(pedidoId) }
  });

  if (!pedido) throw new Error("Pedido não encontrado.");

  const pedidoAtualizado = await prisma.pedidoPatrimonio.update({
    where: { id: Number(pedidoId) },
    data: {
      status: acao,
      respondidoPor: pastorNome,
      respondidoEm: new Date()
    }
  });

  if (acao === "APROVADO") {
    if (pedido.tipo === "MOVIMENTACAO") {
      await prisma.patrimonio.update({
        where: { id: pedido.patrimonioId },
        data: { localizacao: pedido.novaLocalizacao }
      });
    } else if (pedido.tipo === "EMPRESTIMO") {
      await prisma.patrimonio.update({
        where: { id: pedido.patrimonioId },
        data: {
          status: "EMPRESTADO",
          emprestadoParaId: pedido.membroId,
          dataEmprestimo: new Date(),
          dataDevolucaoPrev: pedido.dataDevolucaoPrev
        }
      });
    } else if (pedido.tipo === "ABATE") {
      await prisma.patrimonio.update({
        where: { id: pedido.patrimonioId },
        data: {
          status: "ABATIDO",
          motivoAbate: pedido.motivo,
          dataAbate: new Date(),
          aprovadoPor: pastorNome
        }
      });
    }
  }

  return pedidoAtualizado;
}

module.exports = {
  listBens,
  createBem,
  updateBem,
  registarManutencao,
  devolverBem,
  listMembrosAptosEmprestimo,
  criarPedido,
  listPedidos,
  responderPedido
};