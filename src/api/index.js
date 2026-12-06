import { apiConfig, assertRealApiConfig } from './config'
import { httpApi } from './http'
import { mockApi, resetMockApi } from './mock/mockAdapter'
import { getApiSession } from './session'

export const isMockMode = apiConfig.useMock

if (!isMockMode) assertRealApiConfig()

export const api = isMockMode ? mockApi : httpApi

const mockOperationsTasks = [{ id: 'mock-task-101', roomId: 'mock-room-101', roomNumber: '101', roomName: 'Deluxe Garden',
  taskType: 'CHECKOUT_CLEAN', priority: 'NORMAL', status: 'PENDING', notes: 'Kiểm tra khăn và đồ dùng.', assignedTo: null,
  dueAt: null, startedAt: null, completedAt: null }]
if (isMockMode) api.operations = {
  async getReceptionOverview(params = {}) {
    const date = params.date ?? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
    return { date, arrivalsToday: [], departuresToday: [], pendingBookings: [], inHouseCount: 0,
      arrivalCount: 0, departureCount: 0, pendingBookingCount: 0 }
  },
  async getHousekeepingTasks({ mine = false } = {}) {
    const userId = getApiSession().user?.id
    return structuredClone(mockOperationsTasks.filter((task) => !mine || task.assignedTo === userId))
  },
  async updateHousekeepingTaskStatus(taskId, { status } = {}) {
    const task = mockOperationsTasks.find((item) => item.id === taskId)
    if (!task) throw new Error('Không tìm thấy nhiệm vụ buồng phòng.')
    const transitions = { PENDING: 'IN_PROGRESS', IN_PROGRESS: 'COMPLETED' }
    if (transitions[task.status] !== status) throw new Error('Trạng thái nhiệm vụ không hợp lệ.')
    task.status = status
    if (status === 'IN_PROGRESS') { task.assignedTo ??= getApiSession().user?.id; task.startedAt = new Date().toISOString() }
    if (status === 'COMPLETED') task.completedAt = new Date().toISOString()
    return structuredClone(task)
  },
}

export function resetMockDemo() {
  return resetMockApi()
}

export { ApiError, getErrorMessage } from './errors'
