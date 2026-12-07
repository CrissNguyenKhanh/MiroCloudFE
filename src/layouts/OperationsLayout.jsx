import { BedDouble, BookOpenCheck, CalendarDays, ChartColumnIncreasing, ChevronLeft, ClipboardList, History, LayoutGrid, LogOut, UsersRound, Wrench } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import Brand from '../components/common/Brand'
import { useAuth } from '../contexts/AuthContext'

const roleLabels = { RECEPTIONIST: 'Lễ tân', HOUSEKEEPING: 'Buồng phòng', MANAGER: 'Quản lý', ADMIN: 'Quản trị viên' }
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
      <nav aria-label="Điều hướng vận hành">
        <NavLink to="/operations/rooms" className={linkClass}><LayoutGrid /> Sơ đồ phòng</NavLink>
        {receptionRoles.includes(role) && <NavLink end to="/operations" className={linkClass}><BookOpenCheck /> Tổng quan lễ tân</NavLink>}
        {receptionRoles.includes(role) && <NavLink to="/operations/calendar" className={linkClass}><CalendarDays /> Lịch đặt phòng</NavLink>}
        {receptionRoles.includes(role) && <NavLink to="/operations/front-desk" className={linkClass}><ClipboardList /> Khách đến & trả phòng</NavLink>}
        {receptionRoles.includes(role) && <NavLink to="/operations/stays" className={linkClass}><UsersRound /> Khách đang lưu trú</NavLink>}
        {housekeepingRoles.includes(role) && <NavLink to="/operations/housekeeping" className={linkClass}><BedDouble /> Nhiệm vụ buồng phòng</NavLink>}
        {operationsRoles.includes(role) && <NavLink to="/operations/maintenance" className={linkClass}><Wrench /> Bảo trì phòng</NavLink>}
        {operationsRoles.includes(role) && <NavLink to="/operations/requests" className={linkClass}><ClipboardList /> Yêu cầu lưu trú</NavLink>}
        {receptionRoles.includes(role) && <NavLink to="/operations/analytics" className={linkClass}><ChartColumnIncreasing /> Thống kê sử dụng</NavLink>}
        {managerRoles.includes(role) && <NavLink to="/operations/logs" className={linkClass}><History /> Lịch sử vận hành</NavLink>}
      </nav>
      <div className="admin-sidebar__bottom">
        <div className="admin-user"><span>{user?.fullName?.charAt(0) || 'S'}</span><div><strong>{user?.fullName || user?.email}</strong><small>{roleLabels[role] ?? role}</small></div></div>
        <NavLink to="/"><ChevronLeft /> Về trang khách</NavLink>
        <button type="button" onClick={signOut}><LogOut /> Đăng xuất</button>
      </div>
    </aside>
    <main className="admin-main"><Outlet /></main>
  </div>
}
