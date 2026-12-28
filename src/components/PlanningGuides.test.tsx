import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FamilyBudget } from './PlanningGuides';

describe('family weekend budget interaction', () => {
  it('updates totals for new keycards and optional expenses without a lodging quote', () => {
    render(<FamilyBudget locale="no"/>);
    const total = document.querySelector('output');
    expect(total).toHaveAttribute('data-budget-total','2900');
    const cards = screen.getAllByRole('radio');
    expect(cards).toHaveLength(4);
    for (const [index, price] of ['2900','3050','2990','3140'].entries()) {
      fireEvent.click(cards[index]);
      expect(total).toHaveAttribute('data-budget-total',price);
    }
    fireEvent.click(cards[0]);
    fireEvent.change(screen.getByLabelText(/Nye Keycards/), {target:{value:'4'}});
    fireEvent.change(screen.getByLabelText(/Skiutleie \(NOK\)/), {target:{value:'1200'}});
    fireEvent.change(screen.getByLabelText(/Mat og drikke \(NOK\)/), {target:{value:'500'}});
    expect(total).toHaveAttribute('data-budget-total','4920');
    fireEvent.change(screen.getByLabelText(/Nye Keycards/), {target:{value:'6'}});
    fireEvent.click(cards[3]);
    expect(total).toHaveAttribute('data-budget-total','5320');
    expect(screen.getByRole('link',{name:'Bestill overnatting'})).toHaveAttribute('href','/overnatting/');
    expect(screen.queryByLabelText(/overnatting/i)).not.toBeInTheDocument();
  });
});
