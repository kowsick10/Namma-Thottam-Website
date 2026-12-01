import { Link } from 'react-router-dom';
import { Bike } from 'lucide-react';
import StaffLogin from '../components/StaffLogin';

export default function PartnerLogin() {
  return (
    <StaffLogin role="ROLE_DELIVERY_PARTNER" home="/partner" title="Delivery partner" subtitle="Login to start your shift" icon={Bike}
      wrongRoleMessage="This account is not a delivery partner account."
      gradient="bg-gradient-to-b from-leaf-800 to-leaf-600"
      footer={<>New here? <Link to="/partner/register" className="font-semibold text-leaf-700">Become a delivery partner</Link></>} />
  );
}
