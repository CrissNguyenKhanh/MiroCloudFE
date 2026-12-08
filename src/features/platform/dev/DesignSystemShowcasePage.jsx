import { useState } from "react";
import { Bell, Plus, ShieldCheck } from "lucide-react";
import { ACCOUNT_ROLES } from "../../../shared/auth/rbac";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  Checkbox,
  ConfirmDialog,
  Drawer,
  FormField,
  Input,
  Modal,
  PageHeader,
  PasswordInput,
  RoleBadge,
  SearchInput,
  Select,
  SkeletonCards,
  StatCard,
  StatusBadge,
  Switch,
  Tabs,
} from "../../../shared/ui";

export default function DesignSystemShowcasePage() {
  const [tab, setTab] = useState("overview");
  const [checked, setChecked] = useState(true);
  const [switched, setSwitched] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="container" style={{ paddingBlock: 48 }}>
      <div className="platform-stack">
        <PageHeader
          eyebrow="Development Showcase (DEV Only)"
          title="CloudStay 2.0 Design System"
          description="Trang kiểm thử bộ component dùng chung (không hiển thị trong production navigation)."
          breadcrumbs={[
            { label: "CloudStay", to: "/" },
            { label: "UI Showcase" },
          ]}
          actions={(
            <>
              <Button variant="outline" onClick={() => setDrawerOpen(true)}>Mở Drawer</Button>
              <Button variant="accent" onClick={() => setModalOpen(true)} leftIcon={<Plus size={16} />}>Mở Modal</Button>
              <Button variant="danger" onClick={() => setConfirmOpen(true)}>Confirm Dialog</Button>
            </>
          )}
        />

        <div className="ui-stat-grid">
          <StatCard label="Tổng tài khoản" value={128} sublabel="+12 trong 30 ngày" icon={<ShieldCheck size={18} />} tone="navy" />
          <StatCard label="Nhân viên" value={18} sublabel="4 vai trò khách sạn" icon={<Bell size={18} />} tone="gold" />
          <StatCard label="ACTIVE" value={124} sublabel="96.8% hoạt động" tone="success" />
          <StatCard label="LOCKED" value={4} sublabel="Đang tạm khóa" tone="danger" />
        </div>

        <Card>
          <CardHeader title="Buttons, Badges & Roles" />
          <div className="platform-stack">
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <Button variant="primary">Primary Navy</Button>
              <Button variant="accent">Champagne Gold</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="subtle">Subtle</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Danger</Button>
              <Button variant="primary" loading>Đang xử lý…</Button>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {ACCOUNT_ROLES.map((role) => (
                <RoleBadge key={role} role={role} showApiCode />
              ))}
              <StatusBadge status="active" label="ACTIVE" />
              <StatusBadge status="locked" label="LOCKED" />
              <Badge tone="gold">Champagne Badge</Badge>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <Avatar name="Nguyễn Khánh" size="sm" />
              <Avatar name="Trần Minh Nam" size="md" />
              <Avatar name="Lê Hiền" size="lg" />
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Form Controls & Tabs" />
          <div className="platform-stack">
            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                { value: "overview", label: "Tổng quan", count: 4 },
                { value: "security", label: "Bảo mật" },
                { value: "audit", label: "Audit Logs" },
              ]}
            />
            <div className="form-grid form-grid--two">
              <FormField label="Tìm kiếm" htmlFor="ds-search">
                <SearchInput id="ds-search" value="" onChange={() => {}} />
              </FormField>
              <FormField label="Mật khẩu" htmlFor="ds-pass">
                <PasswordInput id="ds-pass" defaultValue="Secret123!" />
              </FormField>
              <FormField label="Input có lỗi" htmlFor="ds-err" error="Giá trị chưa hợp lệ.">
                <Input id="ds-err" invalid defaultValue="abc" />
              </FormField>
              <FormField label="Lựa chọn" htmlFor="ds-sel">
                <Select id="ds-sel" options={[{ value: "vi", label: "Tiếng Việt" }, { value: "en", label: "English" }]} />
              </FormField>
            </div>
            <Checkbox label="Xác nhận điều khoản" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            <Switch label="Bật thông báo realtime" description="Nhận tín hiệu WebSocket" checked={switched} onChange={setSwitched} />
          </div>
        </Card>

        <SkeletonCards count={4} />

        <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Demo Modal" eyebrow="UI Kit">
          <p>Hộp thoại hỗ trợ Focus Trap và phím Escape.</p>
        </Modal>
        <ConfirmDialog
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onConfirm={() => setConfirmOpen(false)}
          title="Xác nhận thao tác mẫu"
          description="Minh họa hộp thoại xác nhận thay thế window.confirm()."
        />
        <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Demo Drawer" eyebrow="Chi tiết">
          <p>Nội dung chi tiết dạng ngăn kéo trượt bên phải.</p>
        </Drawer>
      </div>
    </div>
  );
}
