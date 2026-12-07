import { BedDouble, BookOpenCheck, CalendarDays, ChartColumnIncreasing, ChevronLeft, ClipboardList, History, LayoutGrid, LogOut, UsersRound, Wrench } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import Brand from '../components/common/Brand'
import { useAuth } from '../contexts/AuthContext'

const roleLabels = { RECEPTIONIST: 'Lá»… tÃ¢n', HOUSEKEEPING: 'Buá»“ng phÃ²ng', MANAGER: 'Quáº£n lÃ½', ADMIN: 'Quáº£n trá»‹ viÃªn' }
const receptionRoles = ['RECEPTIONIST', 'MANAGER', 'ADMIN']
const housekeepingRoles = ['HOUSEKEEPING', 'MANAGER', 'ADMIN']
const operationsRoles = ['RECEPTIONIST', 'HOUSEKEEPING', 'MANAGER', 'ADMIN']
const managerRoles = ['MANAGER', 'ADMIN']

export default function OperationsLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const role = String(user?.role ?? '').toUpperCase()
  const linkClass = ({ isActive }) => `admin-nav-link${isActive ? ' admin-nav-link--active' : ''}`
  const signOut = () => { logout(); navigate('/') }
  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <Brand light />
      <div className="admin-sidebar__label">Hotel Operations</div>
      <nav aria-label="Äiá»u hÆ°á»›ng váº­n hÃ nh">
        <NavLink to="/operations/rooms" className={linkClass}><LayoutGrid /> SÆ¡ Ä‘á»“ phÃ²ng</NavLink>
        {receptionRoles.includes(role) && <NavLink end to="/operations" className={linkClass}><BookOpenCheck /> Tá»•ng quan lá»… tÃ¢n</NavLink>}
        {receptionRoles.includes(role) && <NavLink to="/operations/calendar" className={linkClass}><CalendarDays /> Lá»‹ch Ä‘áº·t phÃ²ng</NavLink>}
        {receptionRoles.includes(role) && <NavLink to="/operations/front-desk" className={linkClass}><ClipboardList /> KhÃ¡ch Ä‘áº¿n & tráº£ phÃ²ng</NavLink>}
        {receptionRoles.includes(role) && <NavLink to="/operations/stays" className={linkClass}><UsersRound /> KhÃ¡ch Ä‘ang lÆ°u trÃº</NavLink>}
        {housekeepingRoles.includes(role) && <NavLink to="/operations/housekeeping" className={linkClass}><BedDouble /> Nhiá»‡m vá»¥ buá»“ng phÃ²ng</NavLink>}
        {operationsRoles.includes(role) && <NavLink to="/operations/maintenance" className={linkClass}><Wrench /> Bảo trì phòng</NavLink>}
        {operationsRoles.includes(role) && <NavLink to="/operations/requests" className={linkClass}><ClipboardList /> Yêu cầu lưu trú</NavLink>}
        {receptionRoles.includes(role) && <NavLink to="/operations/analytics" className={linkClass}><ChartColumnIncreasing /> Thống kê sử dụng</NavLink>}
        {managerRoles.includes(role) && <NavLink to="/operations/logs" className={linkClass}><History /> Lịch sử vận hành</NavLink>}
      </nav>
      <div className="admin-sidebar__bottom">
        <div className="admin-user"><span>{user?.fullName?.charAt(0) || 'S'}</span><div><strong>{user?.fullName || user?.email}</strong><small>{roleLabels[role] ?? role}</small></div></div>
        <NavLink to="/"><ChevronLeft /> Vá» trang khÃ¡ch</NavLink>
        <button type="button" onClick={signOut}><LogOut /> ÄÄƒng xuáº¥t</button>
      </div>
    </aside>
    <main className="admin-main"><Outlet /></main>
  </div>
}
