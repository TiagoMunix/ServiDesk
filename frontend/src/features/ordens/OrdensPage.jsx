import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/features/auth/AuthContext";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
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
const money = (v) =>
  Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const date = (v) => (v ? new Date(v).toLocaleString("pt-BR") : "—");
const blank = {
  cliente_id: "",
  tipo_servico_id: "",
  usuario_id: "",
  descricao: "",
  valor: "0",
};
export function OrdensPage() {
  const { ehAdmin } = useAuth(),
    qc = useQueryClient(),
    toast = useToast();
  const [params, setParams] = useSearchParams();
  const [form, setForm] = useState(null),
    [aberta, setAberta] = useState(null),
    [busca, setBusca] = useState(""),
    [obs, setObs] = useState(""),
    [interna, setInterna] = useState(false),
    [confirmar, setConfirmar] = useState(false),
    [confirmarStatus, setConfirmarStatus] = useState(null);
  const q = useQuery({
    queryKey: ["ordens"],
    queryFn: () => api("/ordens").then((r) => r.data),
  });
  const detail = useQuery({
    queryKey: ["ordens", aberta],
    queryFn: () => api(`/ordens/${aberta}`).then((r) => r.data),
    enabled: !!aberta,
  });
  const cad = useQuery({
    queryKey: ["ordens-opcoes"],
    enabled: ehAdmin,
    queryFn: async () => {
      const [clientes, servicos, usuarios, status] = await Promise.all(
        [
          "/cadastros/clientes",
          "/cadastros/tipos_servicos",
          "/usuarios",
          "/cadastros/status",
        ].map((x) => api(x).then((r) => r.data)),
      );
      return { clientes, servicos, usuarios, status };
    },
  });
  const m = useMutation({
    mutationFn: ({ path, method, body }) => api(path, { method, body }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["ordens"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.sucesso(r.message);
      setForm(null);
      setObs("");
      setConfirmar(false);
    },
  });
  function save(e) {
    e.preventDefault();
    const { id, ...d } = form;
    const body = {
      cliente_id: Number(d.cliente_id),
      tipo_servico_id: Number(d.tipo_servico_id),
      usuario_id: Number(d.usuario_id),
      descricao: d.descricao,
      valor: Number(d.valor),
    };
    if (id) body.status_id = Number(d.status_id);
    m.mutate({
      path: id ? `/ordens/${id}` : "/ordens",
      method: id ? "PATCH" : "POST",
      body,
    });
  }
  const change = (k) => (e) => {
    const v = e.target.value;
    setForm((old) => ({
      ...old,
      [k]: v,
      ...(k === "tipo_servico_id"
        ? {
            valor:
              cad.data.servicos.find((s) => s.id === Number(v))?.valor_base ??
              0,
          }
        : {}),
    }));
  };
  const select = (label, k, items) => (
    <Field rotulo={label} obrigatorio>
      <Select required value={form[k]} onChange={change(k)}>
        <option value="">Selecione</option>
        {(items ?? [])
          .filter((i) => i.ativo || i.id === Number(form[k]))
          .map((i) => (
            <option key={i.id} value={i.id}>
              {i.nome}
              {!i.ativo ? " (inativo)" : ""}
            </option>
          ))}
      </Select>
    </Field>
  );
  const rows = (q.data ?? []).filter(
    (o) =>
      (!params.get("tipo") || o.status_tipo === params.get("tipo")) &&
      `${o.id} ${o.cliente} ${o.tipo_servico} ${o.descricao}`
        .toLowerCase()
        .includes(busca.toLowerCase()),
  );
  const o = detail.data;
  const statusDisponiveis = useQuery({
    queryKey: ["status-ordens"],
    queryFn: () =>
        api("/cadastros/status?ativos=1")
            .then(r => r.data)
});
  return (
    <>
      <PageHeader
        titulo={ehAdmin ? "Ordens de serviço" : "Minhas ordens"}
        descricao={
          ehAdmin
            ? "Gerencie e acompanhe os serviços."
            : "Acompanhe as ordens relacionadas a você."
        }
        acoes={
          ehAdmin && (
            <Button
              onClick={() => {
                m.reset();
                setForm({ ...blank });
              }}
            >
              Nova ordem
            </Button>
          )
        }
      />
      <Card className="p-4 mb-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            placeholder="Buscar ordem, cliente ou serviço"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <Select
            value={params.get("tipo") ?? ""}
            onChange={(e) =>
              setParams(e.target.value ? { tipo: e.target.value } : {})
            }
          >
            <option value="">Todos os status</option>
            {[
              ["aberto", "Abertas"],
              ["andamento", "Em andamento"],
              ["concluido", "Concluídas"],
              ["cancelado", "Canceladas"],
            ].map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </div>
      </Card>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <Alert tom="perigo">{q.error.message}</Alert>
      ) : (
        <div className="grid gap-3">
          {!rows.length && (
            <Card className="p-5">Nenhuma ordem encontrada.</Card>
          )}
          {rows.map((r) => (
            <Card key={r.id} className="p-4">
              <button
                className="w-full text-left cursor-pointer"
                onClick={() => {
                  m.reset();
                  setAberta(r.id);
                  setConfirmar(false);
                }}
              >
                <div className="flex justify-between gap-2">
                  <strong>
                    #{r.id} · {r.tipo_servico}
                  </strong>
                  <Badge tom={r.status_cor}>{r.status}</Badge>
                </div>
                <p className="text-sm text-texto-suave">
                  {r.cliente} · {r.usuario} · {money(r.valor)}
                </p>
                <p className="mt-2">{r.descricao}</p>
              </button>
            </Card>
          ))}
        </div>
      )}
      {aberta && !form && !confirmarStatus && (
        <Modal
          aberto
          titulo={`Ordem #${aberta}`}
          onFechar={() => {
            setAberta(null);
            setObs("");
          }}
          rodape={
            ehAdmin &&
            o && (
              <>
                <Button
                  variante="perigo-fantasma"
                  onClick={() => setConfirmar(true)}
                >
                  Excluir
                </Button>
                <Button
                  onClick={() => {
                    m.reset();
                    setForm({ ...o });
                  }}
                >
                  Editar
                </Button>
              </>
            )
          }
        >
          {detail.isPending ? (
            <LoadingState />
          ) : detail.isError ? (
            <Alert tom="perigo">{detail.error.message}</Alert>
          ) : (
            o && (
              <div className="flex flex-col gap-3">
                <Badge tom={o.status_cor}>{o.status}</Badge>
                {!ehAdmin &&
    statusDisponiveis.data
        ?.filter(s =>
            (o.status_tipo === "aberto" &&
                s.tipo === "andamento") ||
            (o.status_tipo === "andamento" &&
                s.tipo === "concluido")
        )
        .map(s => (
            <Button
                key={s.id}
                carregando={m.isPending}
                onClick={() => setConfirmarStatus(s)}
            >
                {s.tipo === "andamento"
                    ? "Iniciar serviço"
                    : "Concluir serviço"}
            </Button>
        ))
}
                <p>Cliente: {o.cliente}</p>
                <p>Serviço: {o.tipo_servico}</p>
                <p>Usuário: {o.usuario}</p>
                <p>Valor: {money(o.valor)}</p>
                <p>Abertura: {date(o.data_abertura)}</p>
                <p>{o.descricao}</p>
                <h3 className="font-semibold border-t border-borda pt-3">
                  Histórico
                </h3>
                {o.historico.map((h) => (
                  <div key={h.id} className="border-l-2 border-borda pl-3">
                    <p className="font-medium">
                      {h.tipo} · {h.usuario}
                    </p>
                    <p>
                      {h.texto ||
                        [h.valor_anterior, h.valor_novo]
                          .filter(Boolean)
                          .join(" → ")}
                      {h.interna ? " (interna)" : ""}
                    </p>
                    <p className="text-sm text-texto-suave">
                      {date(h.criado_em)}
                    </p>
                  </div>
                ))}
                {m.error && <Alert tom="perigo">{m.error.message}</Alert>}
                
                    <Textarea
    placeholder="Adicionar observação"
    value={obs}
    onChange={e => setObs(e.target.value)}
/>

{ehAdmin && (
    <Checkbox
        rotulo="Observação interna"
        checked={interna}
        onChange={e => setInterna(e.target.checked)}
    />
)}

<Button
    disabled={!obs.trim()}
    carregando={m.isPending}
    onClick={() =>
        m.mutate({
            path: `/ordens/${o.id}/observacoes`,
            method: "POST",
            body: {
                texto: obs,
                interna: ehAdmin && interna
            }
        })
    }
>
    Registrar observação
</Button>

{ehAdmin && confirmar && (
    <Alert tom="perigo">
        Excluir esta ordem e seu histórico?

        <Button
            variante="perigo"
            carregando={m.isPending}
            onClick={() =>
                m.mutate(
                    {
                        path: `/ordens/${o.id}`,
                        method: "DELETE"
                    },
                    {
                        onSuccess: () => setAberta(null)
                    }
                )
            }
        >
            Confirmar exclusão
        </Button>
    </Alert>
)}
                  
                
              </div>
            )
          )}
        </Modal>
      )}
      {form && (
        <Modal
          aberto
          titulo={form.id ? "Editar ordem" : "Nova ordem"}
          onFechar={() => setForm(null)}
          rodape={
            <Button
              type="submit"
              form="ordem"
              carregando={m.isPending}
              disabled={!cad.data}
            >
              Salvar
            </Button>
          }
        >
          <form id="ordem" onSubmit={save} className="flex flex-col gap-3">
            {m.error && <Alert tom="perigo">{m.error.message}</Alert>}
            {cad.isError && <Alert tom="perigo">{cad.error.message}</Alert>}
            {select("Cliente", "cliente_id", cad.data?.clientes)}
            {select("Tipo de serviço", "tipo_servico_id", cad.data?.servicos)}
            {select("Usuário relacionado", "usuario_id", cad.data?.usuarios)}
            <Field rotulo="Descrição" obrigatorio>
              <Textarea
                required
                maxLength={5000}
                value={form.descricao}
                onChange={change("descricao")}
              />
            </Field>
            <Field rotulo="Valor">
              <Input
                type="number"
                min="0"
                step="0.01"
                required
                value={form.valor}
                onChange={change("valor")}
              />
            </Field>
            {form.id && select("Status", "status_id", cad.data?.status)}
          </form>
        </Modal>
      )}
      {confirmarStatus && o && (
    <Modal
        aberto
        titulo={
            confirmarStatus.tipo === "andamento"
                ? "Confirmar início"
                : "Confirmar conclusão"
        }
        onFechar={() => setConfirmarStatus(null)}
        rodape={
            <>
                <Button
                    variante="secundaria"
                    onClick={() => setConfirmarStatus(null)}
                >
                    Cancelar
                </Button>

                <Button
                    carregando={m.isPending}
                    onClick={() =>
                        m.mutate(
                            {
                                path: `/ordens/${o.id}/status`,
                                method: "PATCH",
                                body: {
                                    status_id: confirmarStatus.id
                                }
                            },
                            {
                                onSuccess: () =>
                                    setConfirmarStatus(null)
                            }
                        )
                    }
                >
                    Confirmar
                </Button>
            </>
        }
    >
        <p>
            {confirmarStatus.tipo === "andamento"
                ? "Tem certeza de que deseja iniciar este serviço?"
                : "Tem certeza de que deseja concluir este serviço?"}
        </p>

        {confirmarStatus.tipo === "concluido" && (
            <p className="text-sm text-texto-suave mt-2">
                A ordem será marcada como concluída e não poderá
                ser reaberta por você.
            </p>
        )}

        {m.error && (
            <Alert tom="perigo">{m.error.message}</Alert>
        )}
    </Modal>
)}
    </>
  );
}
