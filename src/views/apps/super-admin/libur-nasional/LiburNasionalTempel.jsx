import { useSelector } from 'react-redux';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import LiburTempelForm from 'src/apps/super-admin/libur-nasional/LiburTempelForm';

const LiburNasionalTempel = () => {
  const userId = useSelector((state) => state.user.userId);

  return (
    <PageContainer title="Tempel Libur Nasional" description="Tempel Libur Nasional">
      <ParentCard title="Form Tempel Massal Libur Nasional">
        <LiburTempelForm key={userId} userId={userId} />
      </ParentCard>
    </PageContainer>
  );
};

export default LiburNasionalTempel;
