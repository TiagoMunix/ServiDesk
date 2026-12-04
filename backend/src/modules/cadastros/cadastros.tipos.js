// Configuração dos cadastros auxiliares: tipo na URL → tabela, colunas, ordem da lista e textos.
// O nome da tabela e das colunas sai SEMPRE desta lista fixa (nunca do usuário), por isso pode entrar na SQL.

// Cores do tema (frontend/src/index.css). Guardamos o nome, não o código da cor: funciona no claro e no escuro.
const CORES = ["neutro", "primaria", "info", "sucesso", "aviso", "perigo"];

// Tipo do status: o que ele significa para as regras (migração 003).
//   aberto    → ainda não começou: o administrador pode editar e cancelar
//   andamento → a equipe está atendendo
//   concluido → encerrado com solução
//   cancelado → encerrado sem solução (destino do botão "Cancelar ordem")
const TIPOS_STATUS = ["aberto", "andamento", "concluido", "cancelado"];

const TIPOS = {
 clientes: { tabela: "clientes", rotulo: "Cliente", genero: "o", maxNome: 120, colunas: ["id","nome","telefone","email","ativo"], ordenacao: "nome" },
 tipos_servicos: { tabela: "tipos_servicos", rotulo: "Tipo de serviço", genero: "o", maxNome: 80, colunas: ["id","nome","descricao","valor_base","ativo"], ordenacao: "nome" },
 status: { tabela: "status_ordens", rotulo: "Status", genero: "o", maxNome: 30, colunas: ["id","nome","tipo","inicial","cor","ordem","ativo"], ordenacao: "ordem, id" }
};
module.exports = { CORES, TIPOS_STATUS, TIPOS };
