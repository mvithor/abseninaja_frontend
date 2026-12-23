import { useState } from "react";
import PropTypes from "prop-types";
import { Box, ButtonBase, Menu, MenuItem } from "@mui/material";
import {
  IconCalendar,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-react";
import { STATUS_JADWAL } from "src/components/jadwal-bk/jadwalConfig";
import { FONT_ISI, RADIUS_TAG, useToken } from "../tampilan/tokenBk";
import { Segmen } from "../tampilan/potonganBk";
import { labelPeriode } from "./kalenderBkUtil";

const TAMPILAN = [
  { nilai: "minggu", label: "Minggu" },
  { nilai: "hari", label: "Hari" },
  { nilai: "bulan", label: "Bulan" },
  { nilai: "agenda", label: "Agenda" },
];

/**
 * Bilah alat Jadwal Konseling (prototipe .jd-fl dan .jd-tb): pemilih lingkup, penyaring status
 * berpenghitung, navigasi periode, dan pemilih tampilan kalender.
 */
const BilahJadwal = ({
  isKoordinator,
  lingkup,
  onLingkup,
  hitungStatus,
  statusAktif,
  onStatus,
  tanggal,
  tampilan,
  onTampilan,
  onGeser,
  onHariIni,
}) => {
  const t = useToken();
  const [menu, setMenu] = useState(null);

  const tombolArah = (arah, label, ikon) => {
    const Icon = ikon;
    return (
      <ButtonBase
        onClick={() => onGeser(arah)}
        aria-label={label}
        sx={{
          width: 36,
          height: 36,
          border: `1px solid ${t.garis}`,
          borderRadius: "8px",
          bgcolor: t.kertas,
          color: t.t7,
          "&:hover": { bgcolor: t.kabut },
        }}
      >
        <Icon size={18} />
      </ButtonBase>
    );
  };

  return (
    <>
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "12px 20px",
        }}
      >
        {isKoordinator && (
          <Segmen
            ariaLabel="Lingkup jadwal"
            opsi={[
              { nilai: "saya", label: "Jadwal saya" },
              { nilai: "semua", label: "Semua BK" },
            ]}
            value={lingkup}
            onChange={onLingkup}
          />
        )}
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          {STATUS_JADWAL.map((s) => {
            const aktif = statusAktif === s.kode;
            return (
              <ButtonBase
                key={s.kode}
                onClick={() => onStatus(aktif ? "" : s.kode)}
                aria-pressed={aktif}
                aria-label={`${s.label}${hitungStatus ? `: ${hitungStatus[s.kode] || 0} sesi` : ""}. ${aktif ? "Hapus saringan" : "Saring"}`}
                sx={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  minHeight: 40,
                  pl: "16px",
                  pr: "8px",
                  border: `1px solid ${aktif ? t.m300 : t.garis}`,
                  borderRadius: "8px",
                  bgcolor: aktif ? t.m100 : t.kertas,
                  color: aktif ? t.m800 : t.t7,
                  font: `600 13px/1 ${FONT_ISI}`,
                  "&:hover": { bgcolor: aktif ? t.m100 : t.kabut },
                }}
              >
                {s.label}
                {/* Angka (termasuk nol) hanya tampil sesudah jadwal berhasil dimuat. */}
                {hitungStatus && (
                  <Box
                    component="b"
                    sx={{
                      minWidth: 28,
                      p: "4px 6px",
                      borderRadius: `${RADIUS_TAG}px`,
                      bgcolor: aktif ? t.kertas : t.kabut,
                      color: t.t9,
                      font: `600 12px/1.2 ${FONT_ISI}`,
                      textAlign: "center",
                    }}
                  >
                    {hitungStatus[s.kode] || 0}
                  </Box>
                )}
              </ButtonBase>
            );
          })}
        </Box>
      </Box>

      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px 16px",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {tombolArah(-1, "Periode sebelumnya", IconChevronLeft)}
          <ButtonBase
            onClick={(e) => setMenu(e.currentTarget)}
            aria-haspopup="menu"
            aria-expanded={Boolean(menu)}
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: "12px",
              minHeight: 40,
              pl: "14px",
              pr: "12px",
              border: `1px solid ${menu ? t.m500 : t.t4}`,
              borderRadius: "8px",
              bgcolor: t.kertas,
              color: t.t9,
              font: `600 14px/1.4 ${FONT_ISI}`,
              boxShadow: menu ? `0 0 0 3px ${t.m100}` : "none",
              "&:hover": { bgcolor: t.kabut },
            }}
          >
            <IconCalendar size={18} style={{ color: t.t5 }} />
            <Box component="span" sx={{ whiteSpace: "nowrap" }}>
              {labelPeriode(tanggal, tampilan)}
            </Box>
            <IconChevronDown size={16} style={{ color: t.t5 }} />
          </ButtonBase>
          {tombolArah(1, "Periode berikutnya", IconChevronRight)}
        </Box>

        <Segmen
          ariaLabel="Tampilan kalender"
          opsi={TAMPILAN}
          value={tampilan}
          onChange={onTampilan}
        />
      </Box>

      <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)}>
        {[
          { label: "Hari ini", tampilan: "hari" },
          { label: "Minggu ini", tampilan: "minggu" },
          { label: "Bulan ini", tampilan: "bulan" },
          { label: "30 hari ke depan", tampilan: "agenda" },
        ].map((o) => (
          <MenuItem
            key={o.label}
            onClick={() => {
              onHariIni(o.tampilan);
              setMenu(null);
            }}
          >
            {o.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

BilahJadwal.propTypes = {
  isKoordinator: PropTypes.bool,
  lingkup: PropTypes.string.isRequired,
  onLingkup: PropTypes.func.isRequired,
  hitungStatus: PropTypes.object,
  statusAktif: PropTypes.string,
  onStatus: PropTypes.func.isRequired,
  tanggal: PropTypes.instanceOf(Date).isRequired,
  tampilan: PropTypes.string.isRequired,
  onTampilan: PropTypes.func.isRequired,
  onGeser: PropTypes.func.isRequired,
  onHariIni: PropTypes.func.isRequired,
};

export default BilahJadwal;
