import { useState } from "react";
import { useCadastro, useSalvarCadastro } from "./api";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import {
  Field,
  Input,
  Select,
  Textarea,
  Checkbox,
} from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Alert, LoadingState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
const tabs = { clientes: "Clientes", tipos_servicos: "Tipos de serviços" };
const defaults = {
  clientes: { nome: "", telefone: "", email: "", ativo: true },
  tipos_servicos: { nome: "", descricao: "", valor_base: 0, ativo: true },
  status: {
    nome: "",
    tipo: "andamento",
    cor: "neutro",
    ordem: 0,
    inicial: false,
    ativo: true,
  },
};
export function CadastrosPage() {
  const [tipo, setTipo] = useState("clientes"),
    [form, setForm] = useState(null);
  const q = useCadastro(tipo),
    m = useSalvarCadastro(tipo),
    toast = useToast();
  const change = (k) => (e) =>
    setForm((v) => ({
      ...v,
      [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value,
    }));
  function save(e) {
    e.preventDefault();
    const { id, ...dados } = form;
    if (tipo === "clientes") dados.email = dados.email || null;
    if (tipo === "tipos_servicos") dados.valor_base = Number(dados.valor_base);
    if (tipo === "status") dados.ordem = Number(dados.ordem);
    m.mutate(
      { id, dados },
      {
        onSuccess: (r) => {
          toast.sucesso(r.message);
          setForm(null);
        },
      },
    );
  }
  return (
    <>
      <PageHeader
        titulo="Cadastros"
        descricao="Gerencie clientes, tipos de serviços."
      />
      <div className="flex flex-wrap gap-2 mb-4">
        {Object.entries(tabs).map(([k, v]) => (
          <Button
            key={k}
            variante={tipo === k ? "primaria" : "secundaria"}
            onClick={() => {
              setTipo(k);
              setForm(null);
              m.reset();
            }}
          >
            {v}
          </Button>
        ))}
      </div>
      <Card className="p-4">
        <div className="flex justify-between mb-4">
          <h2 className="font-semibold">{tabs[tipo]}</h2>
          <Button
            onClick={() => {
              m.reset();
              setForm({ ...defaults[tipo] });
            }}
          >
            Novo cadastro
          </Button>
        </div>
        {q.isPending ? (
          <LoadingState />
        ) : q.isError ? (
          <Alert tom="perigo">{q.error.message}</Alert>
        ) : (
          <div className="divide-y divide-borda">
            {q.data.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium">{item.nome}</p>
                  <p className="text-sm text-texto-suave">
                    {tipo === "clientes"
                      ? `${item.telefone} · ${item.email || "Sem e-mail"}`
                      : tipo === "tipos_servicos"
                        ? `R$ ${Number(item.valor_base).toFixed(2)} · ${item.descricao || ""}`
                        : item.tipo}{" "}
                    · {item.ativo ? "Ativo" : "Inativo"}
                  </p>
                </div>
                <Button
                  variante="secundaria"
                  onClick={() => {
                    m.reset();
                    setForm({ ...item });
                  }}
                >
                  Editar
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
      {form && (
        <Modal
          aberto
          titulo={form.id ? "Editar cadastro" : "Novo cadastro"}
          onFechar={() => setForm(null)}
          rodape={
            <Button type="submit" form="cadastro" carregando={m.isPending}>
              Salvar
            </Button>
          }
        >
          <form id="cadastro" onSubmit={save} className="flex flex-col gap-3">
            {m.error && <Alert tom="perigo">{m.error.message}</Alert>}
            <Field rotulo="Nome" obrigatorio>
              <Input required value={form.nome} onChange={change("nome")} />
            </Field>
            {tipo === "clientes" && (
              <>
                <Field rotulo="Telefone" obrigatorio>
                  <Input
                    required
                    maxLength={20}
                    value={form.telefone}
                    onChange={change("telefone")}
                  />
                </Field>
                <Field rotulo="E-mail">
                  <Input
                    type="email"
                    value={form.email ?? ""}
                    onChange={change("email")}
                  />
                </Field>
              </>
            )}
            {tipo === "tipos_servicos" && (
              <>
                <Field rotulo="Descrição">
                  <Textarea
                    value={form.descricao ?? ""}
                    onChange={change("descricao")}
                  />
                </Field>
                <Field rotulo="Valor base">
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.valor_base}
                    onChange={change("valor_base")}
                  />
                </Field>
              </>
            )}
            {tipo === "status" && (
              <>
                <Field rotulo="Tipo">
                  <Select value={form.tipo} onChange={change("tipo")}>
                    {["aberto", "andamento", "concluido", "cancelado"].map(
                      (v) => (
                        <option key={v}>{v}</option>
                      ),
                    )}
                  </Select>
                </Field>
                <Field rotulo="Cor">
                  <Select value={form.cor} onChange={change("cor")}>
                    {[
                      "neutro",
                      "primaria",
                      "info",
                      "sucesso",
                      "aviso",
                      "perigo",
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </Select>
                </Field>
                <Field rotulo="Ordem">
                  <Input
                    type="number"
                    min="0"
                    max="999"
                    value={form.ordem}
                    onChange={change("ordem")}
                  />
                </Field>
                <Checkbox
                  rotulo="Status inicial"
                  checked={form.inicial}
                  onChange={change("inicial")}
                />
              </>
            )}
            <Checkbox
              rotulo="Ativo"
              checked={form.ativo}
              onChange={change("ativo")}
            />
          </form>
        </Modal>
      )}
    </>
  );
}
