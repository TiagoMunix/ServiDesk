const express = require("express");
const { z } = require("zod");
const { pool, withTransaction } = require("../../config/db");
const {
  validate,
  id,
  idParam,
  textoObrigatorio,
} = require("../../shared/validate");
const { exigirPerfil, PERFIS } = require("../../shared/auth");
const { badRequest, notFound } = require("../../shared/errors");
const { wrapAll, ok, created } = require("../../shared/http");
const cad = require("../cadastros/cadastros.service");
const router = express.Router();
const admin = exigirPerfil(PERFIS.ADMIN);
const SELECT = `SELECT o.*, c.nome AS cliente, t.nome AS tipo_servico, u.nome AS usuario, s.nome AS status, s.tipo AS status_tipo, s.cor AS status_cor FROM ordens_servicos o JOIN clientes c ON c.id=o.cliente_id JOIN tipos_servicos t ON t.id=o.tipo_servico_id JOIN usuarios u ON u.id=o.usuario_id JOIN status_ordens s ON s.id=o.status_id`;
const escopo = (u) =>
  u.perfil === PERFIS.ADMIN ? ["1=1", []] : ["o.usuario_id=?", [u.id]];
async function buscar(id, u, conn = pool, lock = false) {
  const [w, a] = escopo(u);
  const [rows] = await conn.query(
    `${SELECT} WHERE o.id=? AND ${w}${lock ? " FOR UPDATE" : ""}`,
    [id, ...a],
  );
  if (!rows[0]) throw notFound("Ordem não encontrada.");
  return rows[0];
}
async function historico(
  conn,
  ordem,
  usuario,
  tipo,
  anterior,
  novo,
  texto,
  interna = false,
) {
  await conn.query(
    "INSERT INTO historico_ordens (ordem_servico_id,usuario_id,tipo,valor_anterior,valor_novo,texto,interna) VALUES (?,?,?,?,?,?,?)",
    [ordem, usuario, tipo, anterior, novo, texto, interna],
  );
}
const schema = z.object({
  cliente_id: id(),
  tipo_servico_id: id(),
  usuario_id: id(),
  descricao: textoObrigatorio("a descrição", 5000),
  valor: z.coerce.number().min(0).max(99999999.99),
  status_id: id().optional(),
});
async function conferir(d, old = {}) {
  for (const [k, t] of [
    ["cliente_id", "clientes"],
    ["tipo_servico_id", "tipos_servicos"],
    ["status_id", "status"],
  ])
    if (d[k] !== old[k]) await cad.garantirAtivo(t, d[k]);
  if (d.usuario_id !== old.usuario_id) {
    const [[u]] = await pool.query("SELECT ativo FROM usuarios WHERE id=?", [
      d.usuario_id,
    ]);
    if (!u?.ativo) throw badRequest("Usuário inexistente ou inativo.");
  }
}
const ctrl = wrapAll({
  async listar(req, res) {
    const [w, a] = escopo(req.usuario);
    const [rows] = await pool.query(
      `${SELECT} WHERE ${w} ORDER BY o.id DESC`,
      a,
    );
    return ok(res, rows);
  },
  async detalhe(req, res) {
    const o = await buscar(req.params.id, req.usuario);
    const [h] = await pool.query(
      `SELECT h.*,u.nome AS usuario FROM historico_ordens h JOIN usuarios u ON u.id=h.usuario_id WHERE h.ordem_servico_id=? ${req.usuario.perfil === PERFIS.ADMIN ? "" : "AND h.interna=FALSE"} ORDER BY h.criado_em,h.id`,
      [o.id],
    );
    return ok(res, { ...o, historico: h });
  },
  async criar(req, res) {
    const d = { ...req.body, status_id: await cad.statusInicialId() };
    await conferir(d);
    const id = await withTransaction(async (conn) => {
      const [r] = await conn.query(
        "INSERT INTO ordens_servicos (cliente_id,tipo_servico_id,usuario_id,descricao,valor,status_id) VALUES (?,?,?,?,?,?)",
        [
          d.cliente_id,
          d.tipo_servico_id,
          d.usuario_id,
          d.descricao,
          d.valor,
          d.status_id,
        ],
      );
      const o = await buscar(r.insertId, req.usuario, conn);
      await historico(
        conn,
        o.id,
        req.usuario.id,
        "abertura",
        null,
        o.status,
        "Ordem registrada.",
      );
      return o.id;
    });
    return created(res, await buscar(id, req.usuario), {
      message: "Ordem criada.",
    });
  },
  async atualizar(req, res) {
    const id = req.params.id;
    await withTransaction(async (conn) => {
      const old = await buscar(id, req.usuario, conn, true);
      const d = { ...old, ...req.body };
      await conferir(d, old);
      const [[s]] = await conn.query(
        "SELECT tipo,nome FROM status_ordens WHERE id=?",
        [d.status_id],
      );
      const fim = ["concluido", "cancelado"].includes(s.tipo)
        ? old.data_encerramento || new Date()
        : null;
      await conn.query(
        "UPDATE ordens_servicos SET cliente_id=?,tipo_servico_id=?,usuario_id=?,descricao=?,valor=?,status_id=?,data_encerramento=? WHERE id=?",
        [
          d.cliente_id,
          d.tipo_servico_id,
          d.usuario_id,
          d.descricao,
          d.valor,
          d.status_id,
          fim,
          id,
        ],
      );
      if (old.status_id !== d.status_id)
        await historico(
          conn,
          id,
          req.usuario.id,
          "status",
          old.status,
          s.nome,
          null,
        );
      if (Number(old.valor) !== Number(d.valor))
        await historico(
          conn,
          id,
          req.usuario.id,
          "valor",
          String(old.valor),
          String(d.valor),
          null,
        );
      if (
        ["cliente_id", "tipo_servico_id", "usuario_id", "descricao"].some(
          (k) => old[k] !== d[k],
        )
      )
        await historico(
          conn,
          id,
          req.usuario.id,
          "edicao",
          null,
          null,
          "Dados da ordem atualizados.",
        );
    });
    return ok(res, await buscar(id, req.usuario), {
      message: "Ordem atualizada.",
    });
  },
  async atualizarStatus(req, res) {
    const id = req.params.id;
    const { status_id } = req.body;

    await withTransaction(async conn => {
        const ordem = await buscar(id, req.usuario, conn, true);

        const [[status]] = await conn.query(
            "SELECT * FROM status_ordens WHERE id = ? AND ativo = TRUE",
            [status_id]
        );

        if (!status) {
            throw badRequest("Status inválido ou inativo.");
        }

        if (req.usuario.perfil !== PERFIS.ADMIN) {
            const podeAlterar =
                (ordem.status_tipo === "aberto" &&
                    status.tipo === "andamento") ||
                (ordem.status_tipo === "andamento" &&
                    status.tipo === "concluido");

            if (!podeAlterar) {
                throw badRequest("Alteração de status não permitida.");
            }
        }

        const fim = ["concluido", "cancelado"].includes(status.tipo)
            ? ordem.data_encerramento || new Date()
            : null;

        await conn.query(
            `UPDATE ordens_servicos
             SET status_id = ?, data_encerramento = ?
             WHERE id = ?`,
            [status_id, fim, id]
        );

        await historico(
            conn,
            id,
            req.usuario.id,
            "status",
            ordem.status,
            status.nome,
            null
        );
    });

    return ok(res, await buscar(id, req.usuario), {
        message: "Status atualizado."
    });
},
  async observar(req, res) {
    await withTransaction(async (conn) => {
      await buscar(req.params.id, req.usuario, conn, true);
      await historico(
        conn,
        req.params.id,
        req.usuario.id,
        "observacao",
        null,
        null,
        req.body.texto,
        req.usuario.perfil === PERFIS.ADMIN
    ? req.body.interna ?? false
    : false
      );
    });
    return ok(res, null, { message: "Observação registrada." });
  },
  async excluir(req, res) {
    const [r] = await pool.query("DELETE FROM ordens_servicos WHERE id=?", [
      req.params.id,
    ]);
    if (!r.affectedRows) throw notFound("Ordem não encontrada.");
    return ok(res, null, { message: "Ordem excluída." });
  },
});
router.get("/", ctrl.listar);
router.get("/:id", validate({ params: idParam }), ctrl.detalhe);
router.post("/", admin, validate({ body: schema }), ctrl.criar);
router.patch(
    "/:id/status",
    validate({
        params: idParam,
        body: z.object({
            status_id: id()
        })
    }),
    ctrl.atualizarStatus
);
router.patch(
  "/:id",
  admin,
  validate({ params: idParam, body: schema.partial() }),
  ctrl.atualizar,
);
router.post(
    "/:id/observacoes",
    validate({
        params: idParam,
        body: z.object({
            texto: textoObrigatorio("a observação", 5000),
            interna: z.boolean().optional()
        })
    }),
    ctrl.observar
);
router.delete("/:id", admin, validate({ params: idParam }), ctrl.excluir);
module.exports = router;
