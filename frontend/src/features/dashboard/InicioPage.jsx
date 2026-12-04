import { Link } from "react-router-dom";
import { Ticket, CircleDot, Clock, CheckCircle2, XCircle } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Card } from "@/components/ui/Card";
import { Alert } from "@/components/ui/States";
import { useAuth } from "@/features/auth/AuthContext";
import { useDashboard } from "./api";
export function InicioPage() {
  const { usuario, ehAdmin } = useAuth(),
    q = useDashboard(),
    d = q.data;
  const cards = [
    ["Total de ordens", d?.total, Ticket, "primaria", ""],
    ["Abertas", d?.por_tipo.aberto ?? 0, CircleDot, "info", "aberto"],
    ["Em andamento", d?.por_tipo.andamento ?? 0, Clock, "aviso", "andamento"],
    [
      "Concluídas",
      d?.por_tipo.concluido ?? 0,
      CheckCircle2,
      "sucesso",
      "concluido",
    ],
    ["Canceladas", d?.por_tipo.cancelado ?? 0, XCircle, "neutro", "cancelado"],
  ];
  return (
    <>
      <PageHeader
        titulo={`Olá, ${usuario.nome.split(" ")[0]}!`}
        descricao={
          ehAdmin
            ? "Visão geral das ordens de serviço."
            : "Resumo das suas ordens."
        }
      />
      {q.isError && <Alert tom="perigo">{q.error.message}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map(([rotulo, valor, icone, tom, tipo]) => (
          <StatCard
            key={rotulo}
            rotulo={rotulo}
            valor={valor}
            icone={icone}
            tom={tom}
            para={`/ordens${tipo ? `?tipo=${tipo}` : ""}`}
            carregando={q.isPending}
          />
        ))}
      </div>
      <Card className="mt-5 p-5">
        <h2 className="font-semibold mb-4">Ordens por tipo de serviço</h2>
        {d?.servicos.map((s) => (
          <div
            key={s.id}
            className="flex justify-between py-2 border-b border-borda"
          >
            <span>{s.nome}</span>
            <strong>{s.total}</strong>
          </div>
        ))}
        <Link className="text-primaria inline-block mt-4" to="/ordens">
          Ver ordens de serviço
        </Link>
      </Card>
    </>
  );
}
