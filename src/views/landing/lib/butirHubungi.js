// Menyusun daftar butir kontak untuk kartu HubungiKami.
// Butir kontak (WhatsApp dan email) mengikuti kontakTampil; alamat kantor
// mengikuti alamatTampil agar alamat dummy tidak pernah masuk keluaran produksi.
export function susunButirHubungi({
  kontakTampil,
  alamatTampil,
  contact,
  waHref,
  mailHref,
  alamat,
  ikon = {},
}) {
  const butir = [];
  if (kontakTampil) {
    butir.push(
      {
        ikon: ikon.whatsapp,
        label: `WhatsApp ${contact.whatsappDisplay}`,
        href: waHref,
        external: true,
      },
      {
        ikon: ikon.email,
        label: `Email ${contact.email}`,
        href: mailHref,
      },
    );
  }
  if (alamatTampil) {
    butir.push({ ikon: ikon.alamat, label: alamat });
  }
  return butir;
}
