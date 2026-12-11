import { Box } from '@mui/material';
import Grid from "@mui/material/Grid";
// import TopCards from '../../components/dashboards/TopCards';
import WelcomeCard from 'src/components/dashboards-super-admin/WelcomeCard';
import PageContainer from 'src/components/container/PageContainer';
// import EmployeeSalary from '../../components/dashboards/EmployeeSalary';
// import TopPerformers from '../../components/dashboards/TopPerformers';

const SuperAdmin = () => {
  return (
    <PageContainer title="Dasbor Super Admin" description="Dasbor Super Admin">
    <Box>
      <Grid container spacing={3}>
      <Grid size={{ sm: 12, lg: 12 }}>
          <WelcomeCard />
          {/* <TopCards /> */}
        </Grid>
        {/* <Grid item xs={12} lg={8}>
        <TopPerformers />
          
        </Grid>
        <Grid item xs={12} lg={4}>
          <Grid container spacing={3}>
            <Grid item xs={12} sm={6} lg={12}>
            <EmployeeSalary />
            </Grid>
          </Grid>
        </Grid>
        <Grid item xs={12} lg={4}>
          <Grid container spacing={3}>
            <Grid item xs={12} sm={6}>
             
            </Grid>
            <Grid item xs={12} sm={6}>
              
            </Grid>
            <Grid item xs={12}>
            </Grid>
          </Grid>
        </Grid>
        <Grid item xs={12} lg={4}>
        </Grid> */}
      </Grid>
    </Box>
    </PageContainer>
  );
};

export default SuperAdmin;
