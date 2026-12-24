import {
  Box,
  Container,
  Typography,
  Chip,
  Divider,
  List,
  ListItem,
  ListItemText,
  Link,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";

function BulletList({ children }) {
  return (
    <List
      component="ul"
      sx={{
        pl: 3,
        listStyleType: "disc",
        "& .MuiListItem-root": { display: "list-item", py: 0.5, pl: 0 },
      }}
    >
      {children}
    </List>
  );
}

function SectionHeading({ id, children }) {
  return (
    <Typography id={id} variant="h5" gutterBottom sx={{ mt: 4 }}>
      {children}
    </Typography>
  );
}

export default function PrivacyPolicySection() {
  return (
    <Container component="main" maxWidth="md" sx={{ py: 6 }} lang="id">
      <Paper variant="outlined" sx={{ p: { xs: 2.5, md: 4, mb: 8 }, borderRadius: 3 }}>
        {/* Header */}
        <Typography variant="h4" gutterBottom>
          Kebijakan Privasi – Abseninaja
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Berlaku sejak 25 Desember 2026
        </Typography>
        {/* Ringkasan */}
        <Box sx={{ mb: 2, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
          <Chip size="small" label="Ringkasan" color="default" />
          <Typography variant="body1">
            Kami memproses data akun sekolah, admin, guru, staf, siswa, dan wali untuk menghadirkan layanan absensi berbasis
            QR, presensi pegawai, komunikasi sekolah, serta pelaporan. <b>Tidak ada iklan pihak ketiga</b> di aplikasi siswa/wali/guru.
            Untuk presensi, lokasi presisi hanya diminta dari pegawai sekolah (guru dan staf), bukan dari murid atau wali.
          </Typography>
        </Box>

        <Divider sx={{ my: 3 }} />

        {/* 1. Cakupan & Definisi */}
        <SectionHeading id="cakupan">1. Cakupan & Definisi</SectionHeading>
        <Typography variant="body1" sx={{ mb: 1.5 }}>
          Kebijakan ini berlaku untuk aplikasi Android <b>Abseninaja</b> dan portal web admin, super admin, serta pegawai
          sekolah. Abseninaja dikelola oleh PT Wiyata Kompetensia Teknologi. Peran pengguna: Super Admin, Admin Sekolah,
          Kepala Sekolah, Guru, Staf, Siswa, dan Wali. “Data pribadi” adalah informasi yang
          mengidentifikasi individu atau dapat dikaitkan dengan individu. “Pemrosesan” mencakup pengumpulan, penyimpanan,
          penggunaan, berbagi, serta penghapusan data.
        </Typography>

        {/* 2. Data yang Kami Kumpulkan */}
        <SectionHeading id="data">2. Data yang Kami Kumpulkan</SectionHeading>
        <Typography variant="subtitle1" sx={{ mt: 1 }}>
          2.1 Diberikan oleh sekolah
        </Typography>
        <BulletList>
          <ListItem>
            <ListItemText primary="Akun & profil: nama, email, nomor HP, peran, sekolah, kelas, foto profil (opsional)." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Data sekolah: nama sekolah, NPSN, alamat, kontak admin." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Perizinan siswa: alasan izin/sakit dan lampiran (jika diunggah oleh wali siswa)" />
          </ListItem>
          <ListItem>
            <ListItemText primary="Perizinan pegawai: alasan izin/sakit dan lampiran (jika diunggah)." />
          </ListItem>
        </BulletList>

        <Typography variant="subtitle1">2.2 Dikumpulkan secara otomatis saat penggunaan</Typography>
        <BulletList>
          <ListItem>
            <ListItemText primary="Log absensi: waktu scan masuk/pulang, status (Masuk/Terlambat/Hadir/Alpa/Izin/Sakit)" />
          </ListItem>
          <ListItem>
            <ListItemText primary="Data galat dan kinerja aplikasi (lihat 2.6)." />
          </ListItem>
        </BulletList>

        <Typography variant="subtitle1">2.3 Dari pihak ketiga (sesuai fitur)</Typography>
        <BulletList>
          <ListItem>
            <ListItemText primary="Penyimpanan media (gambar/logo) di bucket cloud kami." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Pengiriman notifikasi (termasuk melalui gateway WhatsApp sisi server)." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Pemantauan galat dan kinerja melalui layanan Sentry (lihat 2.6)." />
          </ListItem>
        </BulletList>

        <Typography variant="subtitle1">2.4 Presensi pegawai dan lokasi</Typography>
        <BulletList>
          <ListItem>
            <ListItemText primary="Bila sekolah memakai presensi pegawai, lokasi presisi diminta dari pegawai sekolah (guru dan staf) untuk presensi masuk dan pulang, lewat aplikasi Android atau lokasi peramban di portal web. Murid dan wali tidak diminta lokasi." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Selain lokasi presisi, perangkat juga dapat memberi lokasi perkiraan." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Lokasi diambil hanya saat pegawai menekan Masuk atau Pulang ketika aplikasi atau halaman sedang terbuka. Tidak ada pelacakan di latar belakang." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Pada presensi masuk, lokasi dipakai untuk memeriksa apakah pegawai berada di dalam radius sekolah yang diatur admin sekolah." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Koordinat lintang dan bujur pegawai tidak disimpan. Dari lokasi presensi masuk, yang disimpan hanya hasil pemeriksaan, jarak ke titik sekolah (dibulatkan ke 10 meter), dan akurasi. Lokasi saat pulang tidak disimpan." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Data presensi juga memuat jam masuk dan pulang, status, menit terlambat, sumber, tanda (misalnya perangkat baru), dan pengenal perangkat." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Data presensi dapat dilihat oleh pegawai yang bersangkutan, kepala sekolah (rekap dan riwayat pegawai sekolahnya, serta dapat mengoreksi), dan pengelola platform yang memiliki akses basis data." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Admin sekolah hanya mengatur titik sekolah, radius, dan jam kerja. Saat mengatur titik, admin dapat memakai lokasi perambannya, dan koordinat itu disimpan sebagai titik sekolah." />
          </ListItem>
        </BulletList>

        <Typography variant="subtitle1">2.5 Pengaduan BK dari aplikasi murid</Typography>
        <BulletList>
          <ListItem>
            <ListItemText primary="Murid dapat mengirim pengaduan kepada Guru BK sekolah dari aplikasi murid. Datanya: isi pengaduan (termasuk balasan lanjutan), kategori, urgensi, keterangan lokasi kejadian bila diisi, dan tingkat kelas hanya bila murid memilih menyertakannya." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Isi pengaduan dapat memuat informasi kesehatan, termasuk kesehatan mental." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Data pengaduan dipakai untuk fungsi aplikasi, yaitu agar ditindaklanjuti oleh Guru BK sekolah, dan tidak dibagikan ke pihak lain." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Identitas pengirim tidak disimpan bersama pengaduan. Akun murid dipakai untuk menentukan sekolah dan membatasi jumlah kiriman, dan log server tetap mencatat bahwa sebuah akun mengakses aplikasi pada suatu waktu." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Kode tiket disimpan di ponsel. Bila kode itu hilang, pengaduan tidak bisa dibuka lagi dari aplikasi murid." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Pengaduan BK tidak ikut terhapus saat akun dihapus karena tidak terikat akun. Pengaduan disimpan selama sekolah memakai layanan, dan dapat dihapus atas permintaan sekolah atau dengan menyebut kode tiket." />
          </ListItem>
        </BulletList>

        <Typography variant="subtitle1">2.6 Pemantauan galat dan kinerja (Sentry)</Typography>
        <BulletList>
          <ListItem>
            <ListItemText primary="Aplikasi Android dan portal web memakai layanan pihak ketiga Sentry untuk mendeteksi dan memperbaiki galat aplikasi, serta mengukur kecepatan layar dan permintaan ke server. Data ini tidak dipakai untuk iklan dan tidak dipakai untuk melacak pengguna." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Data diproses di wilayah Amerika Serikat. Perjanjian pemrosesan data (DPA) dengan Sentry sudah ditandatangani." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Yang dikirim hanya dari daftar izin tertutup, yaitu jenis dan pesan galat yang sudah disaring, jejak tumpukan, ID sekolah, peran, ID pengguna berupa angka atau UUID (tanpa nama), versi dan build aplikasi, sistem operasi dan model perangkat, kode galat, pola rute atau layar (misalnya /siswa/:id, bukan alamat aslinya), metode dan status HTTP, serta jenis operasi dan lama proses." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Yang tidak dikirim: nama, email, nomor telepon, NIS/NISN/NIK, sandi, PIN, token, cookie, isi permintaan dan jawaban server, query string (bagian alamat setelah tanda tanya), tautan bertoken, isi notifikasi, catatan izin atau kesehatan, alamat IP (tidak disimpan), tangkapan layar atau rekaman layar, lampiran, dan koordinat lokasi." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Rekaman layar (replay), profiling, dan log konsol dimatikan." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Di aplikasi murid, layar dan rute pengaduan BK tidak diukur kinerjanya sama sekali." />
          </ListItem>
        </BulletList>

        <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
          <Chip label="Tidak dikumpulkan" size="small" sx={{ mr: 1, fontWeight: 600 }} />
          <Typography variant="body1">
            SMS/Log Panggilan, kontak telepon, mikrofon, atau data kesehatan di luar keterangan dan lampiran pada pengajuan izin sakit serta isi pengaduan BK.
          </Typography>
        </Box>

        {/* 3. Tujuan Pemrosesan */}
        <SectionHeading id="tujuan">3. Tujuan Pemrosesan</SectionHeading>
        <BulletList>
          <ListItem>
            <ListItemText primary="Layanan inti absensi & pelaporan" />
          </ListItem>
          <ListItem>
            <ListItemText primary="Keamanan & pencegahan kecurangan" />
          </ListItem>
          <ListItem>
            <ListItemText primary="Peningkatan keandalan dan kinerja (analitik agregat, serta pemantauan galat dan kecepatan lewat Sentry, lihat 2.6)" />
          </ListItem>
          <ListItem>
            <ListItemText primary="Komunikasi operasional (pengumuman/pengingat)" />
          </ListItem>
          <ListItem>
            <ListItemText primary="Tindak lanjut pengaduan BK oleh Guru BK sekolah" />
          </ListItem>
        </BulletList>

        {/* 4. Dasar Pemrosesan & Persetujuan */}
        <SectionHeading id="dasar">4. Dasar Pemrosesan & Persetujuan</SectionHeading>
        <Typography variant="body1" sx={{ mb: 2 }}>
          Kami memproses data berdasarkan <b>pelaksanaan kontrak</b> dengan sekolah/wali, dan <b>kepentingan sah</b> untuk menjaga keamanan layanan. Untuk operasi yang memerlukan persetujuan
          (misalnya unggah foto), kami meminta <i>consent</i> melalui aplikasi/portal admin.
        </Typography>

        {/* 5. Hak & Kontrol Pengguna */}
        <SectionHeading id="hak">5. Hak & Kontrol Pengguna</SectionHeading>
        <BulletList>
          <ListItem>
            <ListItemText primary="Akses/koreksi profil melalui aplikasi/portal." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Keberatan/pembatasan untuk pemrosesan non-esensial." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Kontrol orang tua untuk akun siswa." />
          </ListItem>
        </BulletList>

        {/* 6. Berbagi Data */}
        <SectionHeading id="berbagi">6. Berbagi Data</SectionHeading>
        <Typography variant="body1" sx={{ mb: 2 }}>
          Kami <b>tidak menjual</b> data pribadi. Kami dapat membagikan data kepada penyedia hosting/CDN/bucket, gateway
          pesan (server-side), Sentry untuk pemantauan galat dan kinerja (data diproses di Amerika Serikat, lihat 2.6), sekolah (berbasis peran dengan isolasi)
          <Box
            component="code"
            sx={{
              px: 0.75,
              py: 0.25,
              borderRadius: 1,
              bgcolor: "action.hover",
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            }}
          >
          </Box>
       
        </Typography>

        {/* 7. Keamanan, Retensi & Transfer */}
        <SectionHeading id="keamanan">7. Keamanan, Retensi, & Transfer</SectionHeading>
        <BulletList>
          <ListItem>
            <ListItemText primary="Enkripsi saat transit (HTTPS), kontrol akses berbasis peran, audit admin, proteksi brute force." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Retensi mengikuti masa kerja sama & kebutuhan pelaporan; data tidak aktif diarsipkan & dihapus sesuai kebijakan. Pengecualian: data presensi pegawai tidak dihapus otomatis dan disimpan selama data sekolah ada. Pengaduan BK juga dikecualikan (lihat 2.5)." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Server regional (mis. Indonesia/Singapura); transfer lintas negara tunduk pada perlindungan memadai. Data pemantauan galat dan kinerja diproses oleh Sentry di Amerika Serikat, dengan perjanjian pemrosesan data (DPA) yang sudah ditandatangani." />
          </ListItem>
        </BulletList>

        {/* 8. Anak & Families */}
        <SectionHeading id="anak">8. Anak & Families</SectionHeading>
        <Typography variant="body1" sx={{ mb: 2 }}>
          Akun siswa disediakan oleh sekolah/wali untuk tujuan pendidikan. Tidak ada iklan pihak ketiga dalam pengalaman
          anak; pengumpulan data diminimalkan dan berada di bawah pengawasan orang tua/wali atau sekolah.
        </Typography>

        {/* 9. Penghapusan Akun & Data */}
        <SectionHeading id="hapus">9. Penghapusan Akun & Data</SectionHeading>
        <Box component="ol" sx={{ pl: 3, "& li": { mb: 0.5 } }}>
          <li>
            Ajukan via menu akun di aplikasi atau email ke{" "}
            <Link href="mailto:halo@abseninaja.com">halo@abseninaja.com</Link>.
          </li>
          <li>Verifikasi kepemilikan.</li>
          <li>Nonaktifkan akun & hentikan notifikasi.</li>
          <li>
            Hapus data yang tidak diwajibkan hukum; simpan catatan minimal untuk audit. Pegawai yang memiliki catatan
            presensi tidak dihapus permanen oleh admin, hanya dinonaktifkan. Pengaduan BK tidak ikut terhapus saat akun dihapus
            (lihat 2.5).
          </li>
          <li>Konfirmasi kepada pemohon dalam 30 hari.</li>
        </Box>

        {/* 10. Izin Android & SDK */}
        <SectionHeading id="izin">10. Izin Android & SDK</SectionHeading>
        <BulletList>
          <ListItem>
            <ListItemText primary="Camera: pemindaian QR absensi." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Photos/Media: unggah foto profil (opsional)." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Post Notifications (Android 13+): pengingat operasional (opsional, dapat dimatikan pengguna)." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Internet/Network: koneksi API." />
          </ListItem>
          <ListItem>
            <ListItemText primary="Location (lokasi presisi dan perkiraan): presensi pegawai, hanya saat menekan Masuk atau Pulang, tanpa pelacakan di latar belakang." />
          </ListItem>
          <ListItem>
            <ListItemText primary="SDK Sentry: pemantauan galat dan kinerja aplikasi (lihat 2.6)." />
          </ListItem>
        </BulletList>
        <Typography variant="body1" sx={{ mb: 2 }}>
          <em>Tidak</em> meminta SMS/Log Panggilan, Kontak, atau Mikrofon.
        </Typography>

        {/* 11. Keamanan Data (ringkas untuk Data safety) */}
        <SectionHeading id="datasafety">11. Ringkasan “Keamanan Data” (untuk Play Console)</SectionHeading>
        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2, mb: 2 }}>
          <Table size="small" aria-label="Data Safety Mapping">
            <TableHead>
              <TableRow>
                <TableCell><b>Kategori</b></TableCell>
                <TableCell><b>Data</b></TableCell>
                <TableCell><b>Dikumpulkan</b></TableCell>
                <TableCell><b>Dibagikan</b></TableCell>
                <TableCell><b>Tujuan</b></TableCell>
                <TableCell><b>Taut ke Identitas</b></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell>Informasi pribadi</TableCell>
                <TableCell>Nama, email, no. HP, peran, sekolah/kelas</TableCell>
                <TableCell>Ya</TableCell>
                <TableCell>Tidak</TableCell>
                <TableCell>Akun & layanan inti</TableCell>
                <TableCell>Ya</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Foto/Media</TableCell>
                <TableCell>Foto profil (opsional), lampiran izin (opsional)</TableCell>
                <TableCell>Opsional</TableCell>
                <TableCell>Tidak</TableCell>
                <TableCell>Identitas akun/administrasi</TableCell>
                <TableCell>Ya</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Aktivitas aplikasi</TableCell>
                <TableCell>Log absensi, interaksi fitur agregat</TableCell>
                <TableCell>Ya</TableCell>
                <TableCell>Tidak</TableCell>
                <TableCell>Layanan inti & peningkatan</TableCell>
                <TableCell>Ya (log absensi)</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Info aplikasi & performa</TableCell>
                <TableCell>Crash log, diagnostik, data kinerja (Sentry, lihat 2.6)</TableCell>
                <TableCell>Ya</TableCell>
                <TableCell>Tidak</TableCell>
                <TableCell>Keandalan dan kinerja aplikasi</TableCell>
                <TableCell>Ya (ID pengguna berupa angka atau UUID, tanpa nama)</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>ID perangkat/aplikasi</TableCell>
                <TableCell>Instance ID (anti-penyalahgunaan)</TableCell>
                <TableCell>Ya</TableCell>
                <TableCell>Tidak</TableCell>
                <TableCell>Keamanan</TableCell>
                <TableCell>Ya</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Lokasi</TableCell>
                <TableCell>Lokasi presisi dan perkiraan (presensi pegawai)</TableCell>
                <TableCell>Ya (pegawai sekolah)</TableCell>
                <TableCell>Tidak</TableCell>
                <TableCell>Presensi pegawai</TableCell>
                <TableCell>Ya</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Kesehatan</TableCell>
                <TableCell>Informasi kesehatan, termasuk kesehatan mental, bila ditulis dalam pengaduan BK</TableCell>
                <TableCell>Opsional (murid)</TableCell>
                <TableCell>Tidak</TableCell>
                <TableCell>Fungsi aplikasi (tindak lanjut Guru BK)</TableCell>
                <TableCell>Identitas tidak disimpan bersama pengaduan</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Konten buatan pengguna</TableCell>
                <TableCell>Pengaduan BK: isi, kategori, urgensi, lokasi kejadian (opsional), tingkat kelas (opsional)</TableCell>
                <TableCell>Opsional (murid)</TableCell>
                <TableCell>Tidak</TableCell>
                <TableCell>Fungsi aplikasi (tindak lanjut Guru BK)</TableCell>
                <TableCell>Identitas tidak disimpan bersama pengaduan</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Keamanan: enkripsi saat transit; kontrol akses berbasis peran; audit admin; proses penghapusan akun/data tersedia.
        </Typography>

        {/* Footer */}
        <Box
          component="footer"
          sx={{
            mt: 4,
            pt: 2,
            borderTop: (theme) => `1px solid ${theme.palette.divider}`,
          }}
        >
          <Typography variant="body2" color="text.secondary" align="center">
            © 2026 Abseninaja / PT Wiyata Kompetensia Teknologi
          </Typography>
        </Box>
      </Paper>
    </Container>
  );
}
