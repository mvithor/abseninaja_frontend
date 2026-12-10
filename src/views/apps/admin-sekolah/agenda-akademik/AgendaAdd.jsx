import { useSelector } from 'react-redux';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import AgendaForm from 'src/apps/admin-sekolah/agenda-akademik/Form/AgendaForm';

const AgendaAdd = () => {
  const userId = useSelector((state) => state.user.userId);

  return (
    <PageContainer title="Tambah Agenda" description="Tambah Agenda">
      <ParentCard title="Form Tambah Agenda">
        <AgendaForm key={userId} userId={userId} />
      </ParentCard>
    </PageContainer>
  );
};

export default AgendaAdd;
