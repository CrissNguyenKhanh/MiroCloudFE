import { describe, expect, it } from 'vitest'
import { isReviewableBooking, validateReview } from './review'

describe('review eligibility and validation', () => {
  it('allows only confirmed stays after their checkout date', () => {
    expect(isReviewableBooking({ status: 'confirmed', checkOutDate: '2028-03-02' }, '2028-03-02')).toBe(true)
    expect(isReviewableBooking({ status: 'cancelled', checkOutDate: '2028-03-01' }, '2028-03-02')).toBe(false)
    expect(isReviewableBooking({ status: 'confirmed', checkOutDate: '2028-03-03' }, '2028-03-02')).toBe(false)
  })

  it('validates rating and the backend title, comment, and display-name limits', () => {
    expect(validateReview({ rating: 0, title: 't'.repeat(101), comment: 'c'.repeat(2001), displayName: 'n'.repeat(61) })).toMatchObject({
      rating: 'Vui lòng chọn số sao từ 1 đến 5.',
      title: 'Tiêu đề tối đa 100 ký tự.',
      comment: 'Nội dung tối đa 2000 ký tự.',
      displayName: 'Tên hiển thị tối đa 60 ký tự.',
    })
    expect(validateReview({ rating: 5, title: 't'.repeat(100), comment: 'c'.repeat(2000), displayName: 'n'.repeat(60) })).toEqual({})
  })
})
