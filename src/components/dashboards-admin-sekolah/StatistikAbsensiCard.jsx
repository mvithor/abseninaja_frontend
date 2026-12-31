import { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Paper,
  Button,
  useTheme,
  Dialog,
  DialogTitle,
  DialogContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";

const fetchIzinData = async () => {
  const response = await axiosInstance.get("/api/v1/admin-sekolah/absensi/izin");
  return response.data.data;
};

// ⛳ BYPASS REDIS CACHE DI SINI
const fetchStats = async () => {
  const response = await axiosInstance.get("/api/v1/admin-sekolah/absensi/statistik", {
    params: { noCache: 1 },
  });
  return response.data;
};

const StatistikAbsensiCard = () => {
  const theme = useTheme();
  const [openModal, setOpenModal] = useState(false);
  const [jawaban, setJawaban] = useState({});

  const { data: izinData = [], isLoading: isIzinLoading } = useQuery({
    queryKey: ["izinData"],
    queryFn: fetchIzinData,
    enabled: openModal,
  });

  useEffect(() => {
    fetchStats()
      .then(setJawaban)
      .catch((error) => {
        console.error("Gagal mengambil statistik awal:", error);
      });
  }, []);

  const stats = jawaban.data || {};
  // Server baru (operasional.MD bagian 103) mengirim murid wajib, belum tercatat, dan sementara di `meta`.
  const meta = jawaban.meta?.murid_wajib !== undefined ? jawaban.meta : null;
  const tanpaData = meta !== null && !meta.murid_wajib;
  const angka = (nilai) => (tanpaData ? "-" : Number(nilai || 0));

  const data = [
    { title: "Siswa Masuk",           value: angka(stats.Hadir) },
    { title: "Siswa Tanpa Keterangan",value: angka(stats["Tanpa Keterangan"]) },
    { title: "Siswa Izin",            value: angka(stats.Izin) },
    { title: "Siswa Terlambat",       value: angka(stats.Terlambat) },
    { title: "Siswa Sakit",           value: angka(stats.Sakit) }, // 🆕 card Sakit
    ...(meta ? [{ title: "Belum Tercatat", value: angka(meta.belum_tercatat), tanpaTombol: true }] : []),
  ];

  const handleOpenModal = () => setOpenModal(true);
  const handleCloseModal = () => setOpenModal(false);

  return (
    <Box sx={{ mb: 4 }}>
      {(tanpaData || meta?.sementara) && (
        <Typography variant="body2" role="status" sx={{ mb: 1, color: theme.palette.text.secondary }}>
          {tanpaData ? "Belum ada data kehadiran" : "Sementara: angka hari ini masih dapat berubah."}
        </Typography>
      )}
      {/* Lima card per baris di lg. Grid CSS supaya baris kedua setinggi baris pertama. */}
      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            sm: "repeat(2, minmax(0, 1fr))",
            md: "repeat(3, minmax(0, 1fr))",
            lg: "repeat(5, minmax(0, 1fr))",
          },
          gridAutoRows: { lg: "1fr" },
        }}
      >
        {data.map((item, index) => (
          // "Belum Tercatat" sendirian di baris kedua pada lg, jadi dibuat selebar baris.
          <Box key={index} sx={item.tanpaTombol ? { gridColumn: { lg: "1 / -1" } } : undefined}>
            <Paper
              elevation={3}
              sx={{
                p: 2,
                height: "100%",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                backgroundColor:
                  theme.palette.mode === "dark"
                    ? theme.palette.action.hover
                    : theme.palette.background.paper,
                boxShadow: theme.shadows[1],
                border:
                  theme.palette.mode === "dark"
                    ? `1px solid ${theme.palette.divider}`
                    : "none",
              }}
            >
              <Box>
                <Typography
                  variant="subtitle1"
                  sx={{ color: theme.palette.text.secondary, fontWeight: 600 }}
                >
                  {item.title}
                </Typography>
                <Typography
                  variant="h4"
                  sx={{ color: theme.palette.text.primary, fontWeight: 600 }}
                >
                  {item.value}
                </Typography>
              </Box>
              {!item.tanpaTombol && (
                <Box sx={{ display: "flex", alignItems: "center" }}>
                  <Button
                    variant="outlined"
                    size="small"
                    sx={{
                      color: theme.palette.primary.main,
                      borderColor: theme.palette.primary.main,
                      fontSize: "0.75rem",
                      padding: "4px 8px",
                      "&:hover": {
                        backgroundColor: theme.palette.primary.main,
                        color: theme.palette.primary.contrastText,
                      },
                    }}
                    // Modal "Lihat" tetap khusus untuk Izin (bisa ditambah endpoint Sakit nanti)
                    onClick={
                      item.title === "Siswa Izin" ? handleOpenModal : undefined
                    }
                  >
                    Lihat
                  </Button>
                </Box>
              )}
            </Paper>
          </Box>
        ))}
      </Box>

      <Dialog open={openModal} onClose={handleCloseModal} maxWidth="md" fullWidth>
        <DialogTitle>Data Izin Siswa</DialogTitle>
        <DialogContent>
          {isIzinLoading ? (
            <Typography>Loading...</Typography>
          ) : izinData.length > 0 ? (
            <TableContainer component={Paper} variant="outlined">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell align="center">
                      <Typography variant="h6">Nama Siswa</Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Typography variant="h6">Kelas</Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Typography variant="h6">Tanggal</Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Typography variant="h6">Keterangan</Typography>
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {izinData.map((izin, index) => (
                    <TableRow key={izin.id || `${izin.nama}-${index}`}>
                      <TableCell align="center">
                        <Typography sx={{ fontSize: "1rem" }}>{izin.nama}</Typography>
                      </TableCell>
                      <TableCell align="center">
                        <Typography sx={{ fontSize: "1rem" }}>{izin.kelas}</Typography>
                      </TableCell>
                      <TableCell align="center">
                        <Typography sx={{ fontSize: "1rem" }}>{izin.tanggal}</Typography>
                      </TableCell>
                      <TableCell align="center">
                        <Typography sx={{ fontSize: "1rem" }}>{izin.keterangan}</Typography>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <Typography>Tidak ada data izin</Typography>
          )}

          <Button
            variant="outlined"
            size="small"
            sx={{
              color: theme.palette.primary.main,
              borderColor: theme.palette.primary.main,
              fontSize: "0.75rem",
              mt: 3,
              padding: "4px 8px",
              "&:hover": {
                backgroundColor: theme.palette.primary.main,
                color: theme.palette.primary.contrastText,
              },
            }}
            onClick={handleCloseModal}
          >
            Tutup
          </Button>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default StatistikAbsensiCard;
