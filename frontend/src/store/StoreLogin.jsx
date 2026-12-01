import { Warehouse } from 'lucide-react';
import StaffLogin from '../components/StaffLogin';

export default function StoreLogin() {
  return (
    <StaffLogin role="ROLE_STORE_MANAGER" home="/store" title="Store login" subtitle="Dark store managers only" icon={Warehouse}
      wrongRoleMessage="This account is not a store manager account."
      gradient="bg-gradient-to-br from-earth-800 to-leaf-800"
      footer="Accounts are created by the Namma Thottam admin." />
  );
}
