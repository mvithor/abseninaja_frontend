// 409 KUNCI_BUAT_BENTROK: ID turunan `kunci_buat` sudah dipakai baris lain dan server tidak membuat apa pun (transaksinya
// dibatalkan). Dikirim ulang paling banyak sekali dengan kunci baru.

/**
 * @param {()=>Promise<any>} kirim membaca kunci yang berlaku saat dipanggil
 * @param {(()=>void)|null} gantiKunci HARUS menyimpan kunci barunya, supaya kiriman ulang sesudah jawaban yang hilang
 *   memakai kunci yang sama dan tidak melahirkan data ganda
 */
export async function kirimBerkunci(kirim, gantiKunci) {
  try {
    return await kirim();
  } catch (galat) {
    const bentrok = galat?.response?.status === 409 && galat.response.data?.kode === 'KUNCI_BUAT_BENTROK';
    if (!bentrok || !gantiKunci) throw galat;
    gantiKunci();
    return kirim();
  }
}
