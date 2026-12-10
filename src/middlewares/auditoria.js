const { AsyncLocalStorage } = require("async_hooks");
const prisma = require("../config/prisma");

const contextoAuditoria = new AsyncLocalStorage();

function middlewareResponsavel(req, res, next) {
  const respHeader = req.headers["x-responsavel"];
  const resp = respHeader ? decodeURIComponent(String(respHeader)).trim() : null;
  contextoAuditoria.run({ responsavel: resp }, () => next());
}

async function registarAuditoria({ igrejaId, modulo, acao, detalhes, responsavel }) {
  try {
    if (!igrejaId) return;
    const store = contextoAuditoria.getStore();
    const respFinal = (store && store.responsavel) || responsavel || "Sistema / Liderança";

    await prisma.documento.create({
      data: {
        igrejaId: Number(igrejaId),
        nome: `[${modulo}] ${acao}`,
        tipo: "AUDIT_LOG",
        url: JSON.stringify({
          modulo,
          acao,
          detalhes: detalhes || "-",
          responsavel: respFinal
        })
      }
    });
  } catch (e) {
    console.error("Falha silenciosa ao gravar auditoria:", e.message);
  }
}

module.exports = { registarAuditoria, middlewareResponsavel };
