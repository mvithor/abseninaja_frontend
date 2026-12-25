import { useRef } from 'react';
import { useMutation } from '@tanstack/react-query';

/**
 * `useMutation` yang mengabaikan kiriman kedua selagi yang pertama belum dijawab. Tombol nonaktif saja tidak cukup:
 * dua ketukan beruntun terjadi sebelum `isPending` sempat tampil di layar.
 */
const useKirimSekali = (opsi) => {
  const mengirimRef = useRef(false);
  const mutation = useMutation({
    ...opsi,
    onSettled: (...argumen) => {
      mengirimRef.current = false;
      opsi.onSettled?.(...argumen);
    },
  });

  return {
    isPending: mutation.isPending,
    mutate: (variabel) => {
      if (mengirimRef.current) return;
      mengirimRef.current = true;
      mutation.mutate(variabel);
    },
  };
};

export default useKirimSekali;
