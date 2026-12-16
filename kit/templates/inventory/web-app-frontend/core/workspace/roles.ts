export type WorkspaceRole = 'owner' | 'member';

export type PermissionRow = {
  label: string;
  owner: string;
  member: string;
};

export const PERMISSION_ROWS: PermissionRow[] = [
  { label: 'Bán hàng (tạo đơn), chọn hoặc thêm khách trong đơn', owner: 'Có', member: 'Có' },
  { label: 'In phiếu bán (A5, K80)', owner: 'Có', member: 'Có' },
  { label: 'Xem đơn hàng', owner: 'Có', member: 'Có (không thấy lãi)' },
  { label: 'Huỷ đơn hàng', owner: 'Có', member: 'Không' },
  { label: 'Xem khách hàng, lịch sử mua, thêm/sửa khách', owner: 'Có', member: 'Có' },
  { label: 'Xoá khách hàng (khi chưa có đơn)', owner: 'Có', member: 'Không' },
  { label: 'Xem tồn kho, sổ kho, cảnh báo sắp hết', owner: 'Có', member: 'Có' },
  { label: 'Tạo phiếu nhập từ NCC', owner: 'Có', member: 'Có' },
  { label: 'Phiếu điều chỉnh tăng, phiếu xuất, huỷ phiếu kho', owner: 'Có', member: 'Không' },
  { label: 'Tạo phiếu kiểm, nhập số đếm thực tế', owner: 'Có', member: 'Có' },
  { label: 'Cân bằng kho, huỷ phiếu kiểm', owner: 'Có', member: 'Không' },
  { label: 'Thêm, sửa, ngừng bán sản phẩm; đặt giá; ngưỡng sắp hết', owner: 'Có', member: 'Không' },
  { label: 'Xem giá nhập, giá trị tồn, giá trị chênh lệch, lãi gộp', owner: 'Có', member: 'Không' },
  { label: 'Danh mục, nhà cung cấp (thêm, sửa, xoá)', owner: 'Có', member: 'Không (chỉ xem)' },
  { label: 'Báo cáo doanh thu & sản phẩm', owner: 'Có', member: 'Không' },
  { label: 'Xuất CSV tồn kho', owner: 'Có (đủ cột)', member: 'Có (không cột giá nhập, giá trị)' },
  { label: 'Cài đặt cửa hàng và phiếu in; mời, xoá thành viên', owner: 'Có', member: 'Không' },
];

export function roleLabel(role: WorkspaceRole | string): string {
  return role === 'owner' ? 'Chủ cửa hàng' : 'Nhân viên';
}
