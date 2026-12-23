import { Box, Card, CardContent, Chip, Skeleton, Stack, Tooltip, Typography } from "@mui/material";
import SingleBedIcon from "@mui/icons-material/SingleBed";
import EmptyState from "../../components/EmptyState";
import { formatCents } from "../../utils/money";
import { WARD_TYPE_LABELS, formatInstant, personName } from "./admissionMeta";

// One tile per bed. Three looks, never colour alone: an occupied bed shows
// the patient's name, an out-of-service bed says so in words, a free bed is
// an outlined empty tile.
function BedTile({ bed }) {
  const occupant = bed.occupant;
  const leaving = occupant?.status === "discharge_ordered";

  const tile = (
    <Box
      sx={{
        border: 1,
        borderRadius: 1.5,
        p: 1,
        minHeight: 74,
        borderColor: occupant ? (leaving ? "secondary.main" : "primary.main") : "divider",
        bgcolor: occupant ? (leaving ? "rgba(156,39,176,0.06)" : "rgba(13,110,110,0.07)") : bed.outOfService ? "action.hover" : "background.paper",
        opacity: bed.outOfService && !occupant ? 0.7 : 1,
      }}
    >
      <Stack direction="row" spacing={0.5} alignItems="center">
        <SingleBedIcon fontSize="small" color={occupant ? "primary" : "disabled"} />
        <Typography variant="subtitle2">{bed.label}</Typography>
      </Stack>
      {occupant ? (
        <>
          <Typography variant="body2" noWrap>
            {personName(occupant.patient)}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="div">
            {occupant.admissionNo}
            {leaving ? " · leaving" : ""}
          </Typography>
        </>
      ) : (
        <Typography variant="caption" color="text.secondary">
          {bed.outOfService ? "Out of service" : "Free"}
        </Typography>
      )}
    </Box>
  );

  if (!occupant) return tile;

  return (
    <Tooltip
      arrow
      title={
        <>
          {personName(occupant.patient)} ({occupant.patient?.patientId})
          <br />
          {occupant.admissionNo} · {occupant.doctorName}
          <br />
          In this bed since {formatInstant(occupant.since)}
          {leaving && (
            <>
              <br />
              Discharge ordered
            </>
          )}
        </>
      }
    >
      {tile}
    </Tooltip>
  );
}

export default function BedBoard({ wards, loading }) {
  if (loading) {
    return (
      <Stack spacing={2}>
        {[0, 1].map((i) => (
          <Skeleton key={i} variant="rounded" height={160} />
        ))}
      </Stack>
    );
  }

  if (!wards?.length) {
    return <EmptyState title="No wards yet" message="An administrator adds wards and beds under Wards & Beds." />;
  }

  return (
    <Stack spacing={2}>
      {wards.map((ward) => (
        <Card key={ward._id} variant="outlined">
          <CardContent>
            <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={1} sx={{ mb: 1.5 }}>
              <div>
                <Typography variant="subtitle1" fontWeight={600}>
                  {ward.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {WARD_TYPE_LABELS[ward.type] || ward.type} · {formatCents(Math.round(ward.dailyRate * 100))} a night
                </Typography>
              </div>
              <Stack direction="row" spacing={1}>
                <Chip size="small" label={`${ward.totals.free} free`} color={ward.totals.free ? "success" : "default"} variant="outlined" />
                <Chip size="small" label={`${ward.totals.occupied} occupied`} variant="outlined" />
                {ward.totals.outOfService > 0 && <Chip size="small" label={`${ward.totals.outOfService} out of service`} variant="outlined" />}
              </Stack>
            </Stack>
            <Box
              sx={{
                display: "grid",
                gap: 1,
                gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))",
              }}
            >
              {ward.beds.map((bed) => (
                <BedTile key={bed._id} bed={bed} />
              ))}
            </Box>
            {ward.beds.length === 0 && (
              <Typography variant="body2" color="text.secondary">
                This ward has no beds yet.
              </Typography>
            )}
          </CardContent>
        </Card>
      ))}
    </Stack>
  );
}
