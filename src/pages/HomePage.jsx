import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ChevronDown, Clock3, Coffee, Leaf, ShieldCheck, Sparkles, Waves } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, isMockMode } from '../api'
import RoomCard from '../components/rooms/RoomCard'
import SearchForm from '../components/rooms/SearchForm'
import { EmptyState, ErrorState, LoadingState } from '../components/common/States'
import { getErrorMessage } from '../api/errors'

const AMENITY_LIMIT = 12

// Nội dung dựa trên quy tắc thật của hệ thống đặt phòng (giờ nhận phòng, hạn hủy, số đêm tối đa).
const FAQ_ITEMS = [
  {
    question: 'Giờ nhận phòng là mấy giờ?',
    answer: 'Giờ nhận phòng chuẩn là 14:00 (giờ Việt Nam) vào ngày bạn chọn.',
  },
  {
    question: 'Tôi có thể đặt tối đa bao nhiêu đêm?',
    answer: 'Mỗi lần đặt được tối đa 30 đêm.',
  },
  {
    question: 'Tôi có thể hủy đặt phòng đến khi nào?',
    answer: 'Bạn có thể tự hủy trước giờ nhận phòng ít nhất 24 giờ, tức là đến 14:00 ngày hôm trước. Sau thời hạn này, website không cho phép tự hủy.',
  },
  {
    question: 'Tôi có cần tài khoản để đặt phòng không?',
    answer: 'Bạn có thể xem phòng và kiểm tra phòng trống mà không cần đăng nhập. Khi đặt phòng, bạn cần đăng nhập để theo dõi và quản lý đặt phòng của mình.',
  },
  {
    question: 'Hai khách có thể đặt trùng một phòng không?',
    answer: 'Không. Mỗi phòng chỉ nhận một đặt phòng cho mỗi đêm. Ngày trả phòng của khách này có thể là ngày nhận phòng của khách khác.',
  },
  {
    question: 'Giá phòng được tính như thế nào?',
    answer: 'Tổng giá bằng giá mỗi đêm nhân với số đêm lưu trú. Giá cuối cùng được xác nhận khi bạn hoàn tất đặt phòng.',
  },
]

export default function HomePage() {
  const [rooms, setRooms] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [amenities, setAmenities] = useState([])
  const requestIdRef = useRef(0)

  // Tiện nghi lấy từ dữ liệu phòng thật; lỗi thì ẩn khối này, không ảnh hưởng phần còn lại.
  useEffect(() => {
    let active = true
    Promise.resolve()
      .then(() => api.rooms.amenities())
      .then((list) => { if (active) setAmenities(Array.isArray(list) ? list.slice(0, AMENITY_LIMIT) : []) })
      .catch(() => { if (active) setAmenities([]) })
    return () => { active = false }
  }, [])

  const loadRooms = async () => {
    const requestId = ++requestIdRef.current
    setStatus('loading')
    try {
      const result = await api.rooms.list()
      if (requestId !== requestIdRef.current) return
      setRooms(result.data.filter((room) => room.featured).slice(0, 3))
      setStatus('success')
    } catch (loadError) {
      if (requestId !== requestIdRef.current) return
      setError(getErrorMessage(loadError))
      setStatus('error')
    }
  }

  useEffect(() => {
    loadRooms()
    return () => {
      requestIdRef.current += 1
    }
  }, [])

  return (
    <>
      <section className="hero">
        <div className="hero__backdrop" aria-hidden="true">
          <span className="hero__sun" />
          <span className="hero__ridge hero__ridge--one" />
          <span className="hero__ridge hero__ridge--two" />
          <span className="hero__building">
            {Array.from({ length: 12 }, (_, index) => <i key={index} />)}
          </span>
        </div>
        <div className="container hero__content">
          <div className="hero__copy">
            <span className="eyebrow eyebrow--light"><Sparkles size={15} /> Chạm vào một kỳ nghỉ khác biệt</span>
            <h1>Nơi nhịp sống chậm lại <em>vừa đủ.</em></h1>
            <p>Phòng nghỉ tinh tế, dịch vụ tận tâm và những khoảng lặng đáng nhớ giữa lòng thành phố.</p>
          </div>
          <div className="hero__trust" aria-label="Cam kết dịch vụ">
            <span><ShieldCheck /> Xác nhận rõ ràng</span>
            <span><Clock3 /> Hỗ trợ 24/7</span>
            <span><Leaf /> Trải nghiệm bền vững</span>
          </div>
        </div>
        <div className="container hero__search-wrap">
          <SearchForm />
          {isMockMode && <p className="demo-ribbon"><span /> Bạn đang khám phá bản demo — mọi dữ liệu đều là mô phỏng.</p>}
        </div>
      </section>

      <section className="section section--rooms">
        <div className="container">
          <div className="section-heading section-heading--split">
            <div>
              <span className="eyebrow">Không gian dành riêng cho bạn</span>
              <h2>Những căn phòng được yêu thích</h2>
            </div>
            <div className="section-heading__aside">
              <p>Từ chuyến đi ngắn ngày đến kỳ nghỉ cùng gia đình, mỗi căn phòng đều mang một nhịp điệu riêng.</p>
              <Link className="text-link" to="/rooms">Khám phá tất cả <ArrowRight size={17} /></Link>
            </div>
          </div>

          {status === 'loading' && <LoadingState label="Đang chuẩn bị những căn phòng nổi bật…" />}
          {status === 'error' && <ErrorState message={error} onRetry={loadRooms} />}
          {status === 'success' && rooms.length === 0 && (
            <EmptyState title="Chưa có phòng nổi bật" message="Bạn vẫn có thể xem toàn bộ phòng đang nhận đặt." />
          )}
          {status === 'success' && rooms.length > 0 && (
            <div className="room-grid room-grid--featured">
              {rooms.map((room) => <RoomCard room={room} key={room.id} />)}
            </div>
          )}
        </div>
      </section>

      <section className="section experience-section">
        <div className="container experience-grid">
          <div className="experience-visual" aria-hidden="true">
            <div className="experience-visual__arch">
              <span className="experience-visual__sun" />
              <span className="experience-visual__water" />
              <span className="experience-visual__chair" />
              <span className="experience-visual__plant" />
            </div>
            <blockquote>“Một nơi để trở về, ngay cả khi bạn chỉ vừa đặt chân đến.”</blockquote>
          </div>
          <div className="experience-copy">
            <span className="eyebrow">Hơn cả một phòng nghỉ</span>
            <h2>Từng chi tiết nhỏ, một cảm giác thật lớn.</h2>
            <p>CloudStay được tạo nên cho những người trân trọng sự yên tĩnh, thẩm mỹ và một trải nghiệm liền mạch từ lúc tìm phòng đến khi rời đi.</p>
            <div className="experience-list">
              <div><Coffee /><span><strong>Bữa sáng địa phương</strong><small>Phục vụ mỗi sáng từ 06:30</small></span></div>
              <div><Waves /><span><strong>Hồ bơi tầng thượng</strong><small>Khoảng trời riêng giữa thành phố</small></span></div>
              <div><Leaf /><span><strong>Chăm sóc có ý thức</strong><small>Tiện nghi thân thiện môi trường</small></span></div>
            </div>
          </div>
        </div>
      </section>

      {amenities.length > 0 && (
        <section className="section section--amenities" aria-labelledby="home-amenities-title">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">Tiện nghi trong phòng</span>
              <h2 id="home-amenities-title">Chọn phòng theo điều bạn cần</h2>
              <p>Bấm vào một tiện nghi để xem những phòng có tiện nghi đó.</p>
            </div>
            <ul className="amenity-chips">
              {amenities.map((name) => (
                <li key={name}>
                  <Link className="amenity-chip" to={`/rooms?amenities=${encodeURIComponent(name)}`}>{name}</Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="section numbers-section">
        <div className="container numbers-grid">
          <div><strong>6</strong><span>hạng phòng</span></div>
          <div><strong>24/7</strong><span>hỗ trợ tại quầy</span></div>
          <div><strong>4.9</strong><span>điểm trải nghiệm mẫu</span></div>
          <div><strong>0</strong><span>phí thanh toán ẩn</span></div>
        </div>
      </section>

      <section className="section faq-section" aria-labelledby="home-faq-title">
        <div className="container faq-layout">
          <div className="section-heading">
            <span className="eyebrow">Câu hỏi thường gặp</span>
            <h2 id="home-faq-title">Những điều bạn nên biết trước khi đặt</h2>
          </div>
          <div className="faq-list">
            {FAQ_ITEMS.map((item) => (
              <details className="faq-item" key={item.question}>
                <summary>
                  <span>{item.question}</span>
                  <ChevronDown size={18} aria-hidden="true" />
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="cta-band" aria-labelledby="home-cta-title">
        <div className="container cta-band__inner">
          <div>
            <h2 id="home-cta-title">Sẵn sàng cho kỳ nghỉ của bạn?</h2>
            <p>Chọn ngày, xem phòng trống và đặt phòng chỉ trong vài bước.</p>
          </div>
          <div className="cta-band__actions">
            <Link className="button button--copper" to="/rooms">Xem phòng trống <ArrowRight size={17} /></Link>
            <Link className="button button--outline-light" to="/bookings">Đặt phòng của tôi</Link>
          </div>
        </div>
      </section>
    </>
  )
}
