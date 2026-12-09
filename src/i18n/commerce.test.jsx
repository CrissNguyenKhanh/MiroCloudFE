import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n, { i18nResources } from './index';
import ServiceCatalogPage from '../pages/ServiceCatalogPage';
import { documentLabel, invoiceMoney } from '../components/invoices/invoiceFormat';
import { orderStatusLabels } from '../components/services/orderManagement';

afterEach(async () => { cleanup(); await i18n.changeLanguage('vi'); });
describe('Commerce VI/EN integration', () => {
  it('has a complete translation and matching interpolation for every Commerce message', () => {
    const vi=i18nResources.vi.commerce,en=i18nResources.en.commerce;
    expect(Object.keys(en).sort()).toEqual(Object.keys(vi).sort());
    expect(Object.keys(vi).length).toBeGreaterThan(600);
    function verifyMessages(source, translated) {
      expect(Object.keys(translated).sort()).toEqual(Object.keys(source).sort());
      for (const key of Object.keys(source)) {
        if (typeof source[key] === 'object') { verifyMessages(source[key], translated[key]); continue; }
        expect(source[key]).toBeTruthy();
        expect(translated[key]).toBeTruthy();
        expect(translated[key].match(/\{\{\w+\}\}/g)??[]).toEqual(source[key].match(/\{\{\w+\}\}/g)??[]);
        expect(translated[key]).not.toMatch(/[ĐđẠ-ỹ]/);
      }
    }
    verifyMessages(vi, en);
  });
  it('changes mounted Commerce headings when the language changes', async () => {
    await i18n.changeLanguage('vi');
    render(<MemoryRouter><ServiceCatalogPage /></MemoryRouter>);
    expect(screen.getByRole('heading',{name:'Dịch vụ khách sạn'})).toBeVisible();
    await act(async()=>{await i18n.changeLanguage('en');});
    expect(screen.getByRole('heading',{name:'Hotel services'})).toBeVisible();
    expect(screen.queryByRole('heading',{name:'Dịch vụ khách sạn'})).not.toBeInTheDocument();
  });
  it('updates status labels, invoice labels and currency formatting without reloading modules', async()=>{
    await i18n.changeLanguage('vi');const vi=invoiceMoney('100000');
    expect(orderStatusLabels.PLACED).toBe('Đã đặt');
    await i18n.changeLanguage('en');
    expect(orderStatusLabels.PLACED).toBe('Placed');
    expect(documentLabel('REFUND_ADJUSTMENT')).toBe('Adjustment document');
    expect(invoiceMoney('100000')).not.toBe(vi);
  });
});
