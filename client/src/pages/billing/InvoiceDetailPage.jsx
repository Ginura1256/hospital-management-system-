import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  IconButton,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PaymentsIcon from "@mui/icons-material/Payments";
import SyncIcon from "@mui/icons-material/Sync";
import PercentIcon from "@mui/icons-material/Percent";
import BlockIcon from "@mui/icons-material/Block";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import { useAuth } from "../../auth/AuthContext";
import { can } from "../../config/permissions";
import { invoicesApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { formatCents } from "../../utils/money";
import InvoiceStatusChip from "./InvoiceStatusChip";
import PaymentDialog from "./PaymentDialog";
import DiscountDialog from "./DiscountDialog";
import VoidDialog from "./VoidDialog";
import useDevice from "../../hooks/useDevice";

const TYPE_LABELS = { consultation: "Consultation", lab: "Laboratory", pharmacy: "Pharmacy", admission: "Ward stay" };

function Row({ label, value, bold = false }) {
  return (
    <Stack direction="row" justifyContent="space-between" sx={{ py: 0.4 }}>
      <Typography variant="body2" sx={{ fontWeight: bold ? 600 : 400 }}>
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: bold ? 600 : 400 }}>
        {value}
      </Typography>
    </Stack>
  );
}

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isPhone } = useDevice();

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState(false);
  const [discounting, setDiscounting] = useState(false);
  const [voiding, setVoiding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setInvoice(await invoicesApi.get(id));
    } catch (err) {
      setError(apiMessage(err, "Could not load the invoice"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // A closed invoice offers no actions at all. The server enforces this; the
  // UI simply stops presenting buttons that would be refused.
  const closed = invoice?.status === "paid" || invoice?.status === "void";
  const canPay = can(user?.role, "invoices", "payment") && !closed && invoice?.balance > 0;
  const canSync = can(user?.role, "invoices", "sync") && !closed;
  const canDiscount =
    can(user?.role, "invoices", "discount") && !closed && invoice?.amountPaid === 0;
  const canVoid = can(user?.role, "invoices", "void") && !closed && invoice?.amountPaid === 0;

  const sync = async () => {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const res = await invoicesApi.sync(id);
      setInvoice(res.data);
      setNotice(res.message);
    } catch (err) {
      setError(apiMessage(err, "Could not sync charges"));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Stack spacing={2}>
        <Skeleton variant="rounded" height={48} />
        <Skeleton variant="rounded" height={260} />
      </Stack>
    );
  }

  if (error && !invoice) {
    return (
      <Stack spacing={2}>
        <Alert severity="error">{error}</Alert>
        <Box>
          <Button startIcon={<ArrowBackIcon />} onClick={() => navigate("/billing")}>
            Back to billing
          </Button>
        </Box>
      </Stack>
    );
  }

  return (
    <Stack spacing={2}>
      <Stack
        direction={{ xs: "column", md: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "stretch", md: "center" }}
        spacing={2}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <IconButton onClick={() => navigate("/billing")} aria-label="Back to billing">
            <ArrowBackIcon />
          </IconButton>
          <Box>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography variant="h5">{invoice.invoiceNo}</Typography>
              <InvoiceStatusChip status={invoice.status} />
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {invoice.patient?.firstName} {invoice.patient?.lastName} ·{" "}
              {invoice.patient?.patientId} · raised {String(invoice.createdAt).slice(0, 10)}
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button
            startIcon={<PictureAsPdfIcon />}
            href={invoicesApi.pdfUrl(invoice._id)}
            target="_blank"
            rel="noopener"
          >
            Invoice PDF
          </Button>
          {canSync && (
            <Button startIcon={<SyncIcon />} onClick={sync} disabled={busy}>
              Sync charges
            </Button>
          )}
          {canDiscount && (
            <Button startIcon={<PercentIcon />} onClick={() => setDiscounting(true)}>
              Discount
            </Button>
          )}
          {canVoid && (
            <Button color="error" startIcon={<BlockIcon />} onClick={() => setVoiding(true)}>
              Void
            </Button>
          )}
          {canPay && (
            <Button
              variant="contained"
              startIcon={<PaymentsIcon />}
              onClick={() => setPaying(true)}
            >
              Add payment
            </Button>
          )}
        </Stack>
      </Stack>

      {notice && (
        <Alert severity="info" onClose={() => setNotice("")}>
          {notice}
        </Alert>
      )}
      {error && (
        <Alert severity="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      {invoice.status === "void" && (
        <Alert severity="warning">
          This invoice was voided. Reason: {invoice.voidReason || "not stated"}
        </Alert>
      )}

      <Card variant="outlined">
        <CardContent>
          <Typography variant="subtitle1" gutterBottom>
            Charges
          </Typography>

          {/* Phones: description and amount on one line, quantity under it.
              In the table the amount is the last column, off a phone screen. */}
          {isPhone ? (
            <Stack divider={<Divider flexItem />} spacing={1}>
              {invoice.lineItems.map((item) => (
                <Stack key={item._id} direction="row" justifyContent="space-between" spacing={1.5}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ wordBreak: "break-word" }}>
                      {item.description}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {TYPE_LABELS[item.type] || item.type}
                      {item.quantity > 1 ? ` · ${item.quantity} × ${formatCents(item.unitPrice)}` : ""}
                    </Typography>
                  </Box>
                  <Typography variant="body2" sx={{ whiteSpace: "nowrap", fontWeight: 500 }}>
                    {formatCents(item.amount)}
                  </Typography>
                </Stack>
              ))}
              {invoice.lineItems.length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  No charges on this invoice.
                </Typography>
              )}
            </Stack>
          ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Type</TableCell>
                <TableCell>Description</TableCell>
                <TableCell align="right">Qty</TableCell>
                <TableCell align="right">Unit</TableCell>
                <TableCell align="right">Amount</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {invoice.lineItems.map((item) => (
                <TableRow key={item._id}>
                  <TableCell>{TYPE_LABELS[item.type] || item.type}</TableCell>
                  <TableCell>{item.description}</TableCell>
                  <TableCell align="right">{item.quantity}</TableCell>
                  <TableCell align="right">{formatCents(item.unitPrice)}</TableCell>
                  <TableCell align="right">{formatCents(item.amount)}</TableCell>
                </TableRow>
              ))}
              {invoice.lineItems.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5}>
                    <Typography variant="body2" color="text.secondary">
                      No charges on this invoice.
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          )}

          <Divider sx={{ my: 2 }} />

          <Box sx={{ maxWidth: 360, ml: "auto" }}>
            <Row label="Subtotal" value={formatCents(invoice.subtotal)} />
            {invoice.discount?.amount > 0 && (
              <Row
                label={`Discount${invoice.discount.reason ? ` · ${invoice.discount.reason}` : ""}`}
                value={`- ${formatCents(invoice.discount.amount)}`}
              />
            )}
            <Row label="Total" value={formatCents(invoice.total)} bold />
            <Row label="Paid" value={formatCents(invoice.amountPaid)} />
            <Row label="Balance due" value={formatCents(invoice.balance)} bold />
          </Box>
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardContent>
          <Typography variant="subtitle1" gutterBottom>
            Payments
          </Typography>

          {invoice.payments.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No payments recorded yet.
            </Typography>
          ) : isPhone ? (
            // Phones: one row per payment with the receipt button in reach.
            <Stack divider={<Divider flexItem />} spacing={1}>
              {invoice.payments.map((payment) => (
                <Stack key={payment._id} direction="row" alignItems="center" spacing={1}>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="body2">
                      {payment.receiptNo} · {formatCents(payment.amount)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: "capitalize" }}>
                      {String(payment.receivedAt).slice(0, 10)} · {payment.method.replace("_", " ")}
                      {payment.reference ? ` · ${payment.reference}` : ""}
                    </Typography>
                  </Box>
                  <IconButton
                    aria-label={`Receipt ${payment.receiptNo} PDF`}
                    href={invoicesApi.receiptUrl(invoice._id, payment._id)}
                    target="_blank"
                    rel="noopener"
                  >
                    <ReceiptLongIcon />
                  </IconButton>
                </Stack>
              ))}
            </Stack>
          ) : (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Receipt</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Method</TableCell>
                  <TableCell>Reference</TableCell>
                  <TableCell>Received by</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell align="right">Receipt PDF</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {invoice.payments.map((payment) => (
                  <TableRow key={payment._id}>
                    <TableCell>{payment.receiptNo}</TableCell>
                    <TableCell>{String(payment.receivedAt).slice(0, 10)}</TableCell>
                    <TableCell sx={{ textTransform: "capitalize" }}>
                      {payment.method.replace("_", " ")}
                    </TableCell>
                    <TableCell>{payment.reference || "—"}</TableCell>
                    <TableCell>{payment.receivedBy?.name || "—"}</TableCell>
                    <TableCell align="right">{formatCents(payment.amount)}</TableCell>
                    <TableCell align="right">
                      <Tooltip title="Download receipt">
                        <IconButton
                          size="small"
                          href={invoicesApi.receiptUrl(invoice._id, payment._id)}
                          target="_blank"
                          rel="noopener"
                        >
                          <ReceiptLongIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <PaymentDialog
        open={paying}
        invoice={invoice}
        onClose={() => setPaying(false)}
        onSaved={(updated) => {
          setPaying(false);
          setInvoice(updated);
          setNotice("Payment recorded.");
        }}
      />

      <DiscountDialog
        open={discounting}
        invoice={invoice}
        onClose={() => setDiscounting(false)}
        onSaved={(updated) => {
          setDiscounting(false);
          setInvoice(updated);
          setNotice("Discount applied.");
        }}
      />

      <VoidDialog
        open={voiding}
        invoice={invoice}
        onClose={() => setVoiding(false)}
        onSaved={(updated) => {
          setVoiding(false);
          setInvoice(updated);
        }}
      />
    </Stack>
  );
}
