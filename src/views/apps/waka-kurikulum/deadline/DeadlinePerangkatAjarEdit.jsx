import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { validate as isUUID } from "uuid";
import { HalamanTenggat } from "./DeadlinePerangkatAjarList";

const DeadlinePerangkatAjarEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const safeId = id && isUUID(id) ? id : null;

  useEffect(() => {
    if (!safeId) navigate("/dashboard/waka-kurikulum/deadline");
  }, [safeId, navigate]);

  if (!safeId) return null;
  return <HalamanTenggat key={safeId} title="Edit Tenggat" dialogRute={{ mode: "ubah", id: safeId }} />;
};

export default DeadlinePerangkatAjarEdit;
