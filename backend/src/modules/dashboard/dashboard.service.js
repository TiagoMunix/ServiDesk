const { pool } = require("../../config/db");
async function resumo(u) {
  const where = u.perfil === "admin" ? "" : "WHERE o.usuario_id=?";
  const args = u.perfil === "admin" ? [] : [u.id];
  const [rows] = await pool.query(
    `SELECT s.tipo,COUNT(*) total FROM ordens_servicos o JOIN status_ordens s ON s.id=o.status_id ${where} GROUP BY s.tipo`,
    args,
  );
  const [servicos] = await pool.query(
    `SELECT t.id,t.nome,COUNT(*) total FROM ordens_servicos o JOIN tipos_servicos t ON t.id=o.tipo_servico_id ${where} GROUP BY t.id,t.nome ORDER BY total DESC`,
    args,
  );
  return {
    total: rows.reduce((a, r) => a + Number(r.total), 0),
    por_tipo: Object.fromEntries(rows.map((r) => [r.tipo, Number(r.total)])),
    servicos,
  };
}
module.exports = { resumo };
