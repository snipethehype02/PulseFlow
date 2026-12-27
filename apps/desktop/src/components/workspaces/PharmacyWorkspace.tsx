import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CheckCircle2, MessageSquareWarning, Minus, Pill, Plus } from "lucide-react";
import {
  Badge,
  BentoCard,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  Input,
} from "@virelon/ui";
import {
  useAddPharmacyStock,
  useAdjustPharmacyStock,
  useAskDoctorPharmacy,
  useHandOverPrescription,
  usePharmacyOrders,
  usePharmacyStock,
  type PharmacyOrder,
} from "../../lib/queries/pharmacy";

interface PharmacyWorkspaceProps {
  facilityId: string;
}

function isExpiringSoon(expiryDate?: string): boolean {
  if (!expiryDate) return false;
  const days = (new Date(expiryDate).getTime() - Date.now()) / 86_400_000;
  return days <= 45;
}

export function PharmacyWorkspace({ facilityId }: PharmacyWorkspaceProps) {
  const { t } = useTranslation("common");
  const stockQuery = usePharmacyStock(facilityId);
  const ordersQuery = usePharmacyOrders(facilityId);
  const addStockMutation = useAddPharmacyStock(facilityId);
  const adjustStockMutation = useAdjustPharmacyStock(facilityId);
  const handOverMutation = useHandOverPrescription(facilityId);
  const askDoctorMutation = useAskDoctorPharmacy(facilityId);

  const [medName, setMedName] = useState("");
  const [strength, setStrength] = useState("");
  const [qty, setQty] = useState("50");
  const [askTarget, setAskTarget] = useState<PharmacyOrder | null>(null);
  const [question, setQuestion] = useState("");

  const stock = stockQuery.data?.items ?? [];
  const orders = ordersQuery.data?.items ?? [];

  async function handleAddStock(e: FormEvent) {
    e.preventDefault();
    const parsedQty = parseInt(qty, 10);
    if (!medName.trim() || !strength.trim() || Number.isNaN(parsedQty) || parsedQty < 1) return;
    await addStockMutation.mutateAsync({
      medicineName: medName.trim(),
      strength: strength.trim(),
      quantity: parsedQty,
    });
    setMedName("");
    setStrength("");
    setQty("50");
  }

  async function handleSendQuery() {
    if (!askTarget || question.trim().length < 3) return;
    await askDoctorMutation.mutateAsync({
      orderId: askTarget.id,
      question: question.trim(),
    });
    setAskTarget(null);
    setQuestion("");
  }

  return (
    <div className="flex flex-col gap-5 min-w-0">
      {/* Prescription Hand-Over Queue */}
      <BentoCard tone="frame" className="flex flex-col gap-3">
        <div className="pf-glass-inner rounded-[20px] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-ink flex items-center gap-2">
              <Pill className="h-5 w-5 text-action" aria-hidden="true" />
              <span>{t("pharmacy.handOverTitle")}</span>
            </h2>
            <Badge variant="action" size="sm">
              {orders.filter((o) => o.status === "pending").length} {t("pharmacy.pending")}
            </Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {orders.map((ord) => (
              <div
                key={ord.id}
                className="rounded-xl border border-line bg-surface p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-action">{ord.prescriptionCode}</span>
                    <Badge
                      variant={ord.status === "handed_over" ? "success" : "urgent"}
                      size="sm"
                    >
                      {ord.status === "handed_over"
                        ? t("pharmacy.handedOver")
                        : t("pharmacy.pending")}
                    </Badge>
                  </div>
                  <p className="text-sm font-bold text-ink">{ord.medicineName}</p>
                  <p className="text-xs text-ink2">
                    {ord.patientLabel} · {ord.dosageInstructions} · {ord.quantity}
                  </p>
                  {ord.allergyWarning && (
                    <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/70 bg-amber-50/90 dark:bg-amber-950/30 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-200">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{ord.allergyWarning}</span>
                    </div>
                  )}
                  {ord.doctorQuestion && (
                    <Badge variant="action" size="sm">
                      {t("pharmacy.querySent")}: {ord.doctorQuestion}
                    </Badge>
                  )}
                </div>
                {ord.status === "pending" && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      loading={handOverMutation.isPending}
                      leftIcon={<CheckCircle2 className="h-4 w-4" />}
                      onClick={() => void handOverMutation.mutateAsync(ord.id)}
                    >
                      {t("pharmacy.handOverBtn")}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<MessageSquareWarning className="h-4 w-4" />}
                      onClick={() => {
                        setAskTarget(ord);
                        setQuestion("");
                      }}
                    >
                      {t("pharmacy.askDoctor")}
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </BentoCard>

      {/* Stock Inventory with Batch & Expiry Monitoring */}
      <Card>
        <CardHeader className="mb-3">
          <CardTitle>{t("pharmacy.stockTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form onSubmit={(e) => void handleAddStock(e)} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <Input
              label={t("pharmacy.medicineName")}
              value={medName}
              onChange={(e) => setMedName(e.target.value)}
            />
            <Input
              label={t("pharmacy.strength")}
              value={strength}
              onChange={(e) => setStrength(e.target.value)}
            />
            <Input
              type="number"
              label={t("pharmacy.quantity")}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
            <Button
              type="submit"
              variant="secondary"
              loading={addStockMutation.isPending}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              {t("pharmacy.addMedicine")}
            </Button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {stock.map((item) => {
              const isLow = item.quantity <= item.reorderLevel;
              const expiring = isExpiringSoon(item.expiryDate);
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-line bg-surface p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-ink">{item.medicineName}</p>
                        <p className="text-xs text-ink2">{item.strength}</p>
                      </div>
                      <Badge variant={isLow ? "urgent" : "success"} size="sm">
                        {isLow ? t("pharmacy.lowStock") : t("pharmacy.inStock")}
                      </Badge>
                    </div>
                    {(item.batchNumber || item.expiryDate) && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink2">
                        {item.batchNumber && <span>{t("pharmacy.batch")}: {item.batchNumber}</span>}
                        {item.expiryDate && (
                          <span className={expiring ? "font-bold text-amber-700 dark:text-amber-300" : ""}>
                            · {t("pharmacy.expiry")}: {item.expiryDate}
                          </span>
                        )}
                        {expiring && (
                          <Badge variant="emergency" size="sm">
                            {t("pharmacy.expiringSoon")}
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-line/60">
                    <span className="text-base font-bold text-ink tabular-nums">
                      {item.quantity} <span className="text-xs font-normal text-ink2">{item.unit}</span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`-1 ${item.medicineName}`}
                        onClick={() => void adjustStockMutation.mutateAsync({ id: item.id, delta: -1 })}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line bg-canvas text-ink hover:border-action"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`+10 ${item.medicineName}`}
                        onClick={() => void adjustStockMutation.mutateAsync({ id: item.id, delta: 10 })}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line bg-canvas text-ink hover:border-action"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Ask Doctor Clarification Dialog */}
      <Dialog
        open={Boolean(askTarget)}
        onClose={() => setAskTarget(null)}
        title={`${t("pharmacy.askDoctor")} · ${askTarget?.prescriptionCode ?? ""}`}
        closeLabel={t("close")}
        size="sm"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setAskTarget(null)}>
              {t("cancel")}
            </Button>
            <Button
              variant="primary"
              loading={askDoctorMutation.isPending}
              disabled={question.trim().length < 3}
              onClick={() => void handleSendQuery()}
            >
              {t("pharmacy.sendQuery")}
            </Button>
          </div>
        }
      >
        <Input
          label={askTarget?.medicineName ?? ""}
          placeholder={t("pharmacy.askDoctorPlaceholder")}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
      </Dialog>
    </div>
  );
}
