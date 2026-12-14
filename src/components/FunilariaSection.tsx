import React, { useMemo, useState } from 'react';
import { Check, Minus, Plus, Trash2, Wrench } from 'lucide-react';
import {
  FUNILARIA_DAMAGE_LEVELS,
  FUNILARIA_PART_GROUPS,
  FUNILARIA_SERVICE_TYPES,
  FunilariaCategoryId,
  FunilariaDamageLevel,
  FunilariaItem,
  FunilariaServiceType,
} from '../types/quote';
import { formatBRL, formatBRLNumberOnly, parseCurrencyInput } from '../utils/formatters';

interface FunilariaSectionProps {
  items: FunilariaItem[];
  onChange: (nextItems: FunilariaItem[]) => void;
}

export const FunilariaSection: React.FC<FunilariaSectionProps> = ({ items, onChange }) => {
  const [selectedCategoryId, setSelectedCategoryId] = useState<FunilariaCategoryId>('portas');
  const [selectedPart, setSelectedPart] = useState<string>(FUNILARIA_PART_GROUPS[0].parts[0]);
  const [selectedServices, setSelectedServices] = useState<FunilariaServiceType[]>([
    'Recuperação',
  ]);
  const [damageDescription, setDamageDescription] = useState<string>('');
  const [damageLevel, setDamageLevel] = useState<FunilariaDamageLevel>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [unitValueInput, setUnitValueInput] = useState<string>('');
  const [unitValue, setUnitValue] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  const activeGroup = useMemo(
    () =>
      FUNILARIA_PART_GROUPS.find((g) => g.id === selectedCategoryId) ||
      FUNILARIA_PART_GROUPS[0],
    [selectedCategoryId]
  );

  const funilariaSubtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + (Number(item.unitValue) || 0) * Math.max(1, Number(item.quantity) || 1),
        0
      ),
    [items]
  );

  const handleSelectCategory = (catId: FunilariaCategoryId) => {
    setSelectedCategoryId(catId);
    const group = FUNILARIA_PART_GROUPS.find((g) => g.id === catId);
    if (group && group.parts.length > 0) {
      setSelectedPart(group.parts[0]);
    }
    setFormError('');
  };

  const toggleDraftService = (srv: FunilariaServiceType) => {
    setFormError('');
    setSelectedServices((prev) =>
      prev.includes(srv) ? prev.filter((item) => item !== srv) : [...prev, srv]
    );
  };

  const handleDraftUnitValueChange = (raw: string) => {
    const sanitized = raw.replace(/[^\d.,]/g, '');
    setUnitValueInput(sanitized);
    setUnitValue(parseCurrencyInput(sanitized));
    setFormError('');
  };

  const handleDraftUnitValueBlur = () => {
    if (unitValue > 0) {
      setUnitValueInput(formatBRLNumberOnly(unitValue));
    } else {
      setUnitValueInput('');
      setUnitValue(0);
    }
  };

  const handleAddItem = () => {
    if (!selectedPart) {
      setFormError('Selecione uma peça para adicionar à funilaria.');
      return;
    }
    if (selectedServices.length === 0) {
      setFormError('Selecione ao menos um tipo de serviço (ex.: Recuperação, Desamassamento).');
      return;
    }

    const safeQty = Math.max(1, Math.floor(Number(quantity) || 1));
    const newItem: FunilariaItem = {
      id: `fun-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      categoryId: activeGroup.id,
      categoryLabel: activeGroup.label,
      partName: selectedPart,
      serviceTypes: [...selectedServices],
      damageDescription: damageDescription.trim(),
      damageLevel,
      quantity: safeQty,
      unitValue,
      unitValueInput: unitValue > 0 ? formatBRLNumberOnly(unitValue) : '',
      notes: notes.trim(),
    };

    onChange([...items, newItem]);
    setDamageDescription('');
    setDamageLevel('');
    setQuantity(1);
    setUnitValue(0);
    setUnitValueInput('');
    setNotes('');
    setFormError('');
  };

  const handleUpdateItem = (id: string, patch: Partial<FunilariaItem>) => {
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleToggleItemService = (item: FunilariaItem, srv: FunilariaServiceType) => {
    const exists = item.serviceTypes.includes(srv);
    if (exists && item.serviceTypes.length <= 1) {
      return;
    }
    const nextServices = exists
      ? item.serviceTypes.filter((s) => s !== srv)
      : [...item.serviceTypes, srv];
    handleUpdateItem(item.id, { serviceTypes: nextServices });
  };

  const handleItemValueChange = (id: string, raw: string) => {
    const sanitized = raw.replace(/[^\d.,]/g, '');
    const numeric = parseCurrencyInput(sanitized);
    handleUpdateItem(id, {
      unitValueInput: sanitized,
      unitValue: numeric,
    });
  };

  const handleItemValueBlur = (item: FunilariaItem) => {
    if (item.unitValue > 0) {
      handleUpdateItem(item.id, {
        unitValueInput: formatBRLNumberOnly(item.unitValue),
      });
    } else {
      handleUpdateItem(item.id, {
        unitValueInput: '',
        unitValue: 0,
      });
    }
  };

  const handleRemoveItem = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  return (
    <section className="border-t border-white/10 bg-[#11141B]">
      {/* Section Header */}
      <div className="px-4 sm:px-6 py-3.5 bg-[#0C0E13] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wrench className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
          <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-[#E7C86A]">
            Seção C · Funilaria
          </h2>
        </div>

        <span className="text-xs font-medium text-[#22D3EE]/90">
          {items.length === 0
            ? 'Nenhuma peça adicionada'
            : `${items.length} ${items.length === 1 ? 'peça' : 'peças'} · Subtotal ${formatBRL(
                funilariaSubtotal
              )}`}
        </span>
      </div>

      {/* Builder Controls */}
      <div className="p-4 sm:p-6 space-y-4 bg-[#12161F]">
        {/* 1. Category Selector (EXCLUSIVELY the 5 specified groups) */}
        <div>
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-2">
            1. Grupo de Peças
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {FUNILARIA_PART_GROUPS.map((group) => {
              const isSelected = group.id === selectedCategoryId;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => handleSelectCategory(group.id)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold uppercase tracking-wide transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#E8CA6B] via-[#D4AF37] to-[#B98E23] border-[#E8CA6B] text-[#090B10] shadow-sm'
                      : 'bg-[#161A23] border-white/10 text-[#D4D4D8] hover:border-[#D4AF37]/50 hover:text-[#E7C86A]'
                  }`}
                >
                  {group.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Individual Part Selector */}
        <div>
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-2">
            2. Selecionar Peça ({activeGroup.label})
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {activeGroup.parts.map((part) => {
              const isSelected = selectedPart === part;
              return (
                <button
                  key={part}
                  type="button"
                  onClick={() => {
                    setSelectedPart(part);
                    setFormError('');
                  }}
                  className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-sm font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#1A202C] border-[#D4AF37] text-white'
                      : 'bg-[#161A23] border-white/10 text-[#D4D4D8] hover:border-white/25'
                  }`}
                >
                  <span>{part}</span>
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-gradient-to-br from-[#E8CA6B] to-[#C2972B] border-[#E8CA6B] text-[#090B10]'
                        : 'bg-[#0C0E13] border-white/20 text-transparent'
                    }`}
                    aria-hidden="true"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Funilaria Service Operations */}
        <div>
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-2">
            3. Tipo de Serviço
          </span>
          <div className="flex flex-wrap gap-2">
            {FUNILARIA_SERVICE_TYPES.map((srv) => {
              const checked = selectedServices.includes(srv);
              return (
                <button
                  key={srv}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => toggleDraftService(srv)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
                    checked
                      ? 'bg-[#1A202C] border-[#22D3EE]/70 text-[#F4F4F5]'
                      : 'bg-[#161A23] border-white/10 text-[#A1A1AA] hover:border-white/25'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-xs border flex items-center justify-center shrink-0 ${
                      checked
                        ? 'bg-[#22D3EE] border-[#22D3EE] text-[#090B10]'
                        : 'border-white/25 text-transparent'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                  <span>{srv}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Damage Description & Damage Level */}
        <div className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr] gap-3">
          <div className="p-2.5 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70">
            <label
              htmlFor="fun-damage-desc"
              className="block text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
            >
              Descrição do dano
            </label>
            <input
              id="fun-damage-desc"
              type="text"
              value={damageDescription}
              onChange={(e) => setDamageDescription(e.target.value)}
              placeholder="Ex.: Amassado na folha, vinco junto ao friso..."
              className="w-full min-h-[36px] px-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/10 rounded-lg focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="p-2.5 rounded-xl bg-[#161A23] border border-white/10">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1">
              Grau de avaria
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {FUNILARIA_DAMAGE_LEVELS.map((level) => {
                const active = damageLevel === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setDamageLevel(active ? '' : level)}
                    className={`min-h-[36px] px-2 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1E2534] border-[#D4AF37] text-[#E7C86A]'
                        : 'bg-[#0C0E13] border-white/10 text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 5. Quantity, Unit Value & Notes */}
        <div className="grid grid-cols-1 sm:grid-cols-[140px_180px_1fr] gap-3">
          {/* Quantity */}
          <div className="p-2.5 rounded-xl bg-[#161A23] border border-white/10">
            <label
              htmlFor="fun-qty"
              className="block text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
            >
              Quantidade
            </label>
            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Diminuir quantidade"
                className="w-9 h-9 rounded-lg bg-[#0C0E13] border border-white/10 flex items-center justify-center text-[#E4E4E7] hover:border-[#D4AF37]/60 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                id="fun-qty"
                type="number"
                min={1}
                inputMode="numeric"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
                className="w-12 text-center font-mono-num text-sm font-bold text-[#F4F4F5] bg-transparent focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                aria-label="Aumentar quantidade"
                className="w-9 h-9 rounded-lg bg-[#0C0E13] border border-white/10 flex items-center justify-center text-[#E4E4E7] hover:border-[#D4AF37]/60 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Unit Value */}
          <div className="p-2.5 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70">
            <label
              htmlFor="fun-unit-value"
              className="block text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
            >
              Valor unitário (R$)
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-2 text-xs font-bold text-[#D4AF37] pointer-events-none">
                R$
              </span>
              <input
                id="fun-unit-value"
                type="text"
                inputMode="decimal"
                value={unitValueInput}
                onChange={(e) => handleDraftUnitValueChange(e.target.value)}
                onBlur={handleDraftUnitValueBlur}
                placeholder="0,00"
                className="w-full min-h-[36px] pl-7 pr-2 text-right font-mono-num text-sm font-bold text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/10 rounded-lg focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          {/* Notes */}
          <div className="p-2.5 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70">
            <label
              htmlFor="fun-notes"
              className="block text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
            >
              Observações da peça
            </label>
            <input
              id="fun-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalhes adicionais, troca ou alinhamento..."
              className="w-full min-h-[36px] px-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/10 rounded-lg focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>

        {formError && (
          <p className="text-xs text-red-400 font-medium">{formError}</p>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <span className="text-xs text-[#A1A1AA]">
            Subtotal do item:{' '}
            <strong className="font-mono-num text-[#E7C86A]">
              {formatBRL(unitValue * Math.max(1, quantity))}
            </strong>
          </span>

          <button
            type="button"
            onClick={handleAddItem}
            className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#E8CA6B] via-[#D4AF37] to-[#B98E23] text-[#090B10] font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide hover:brightness-110 active:scale-[0.99] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Adicionar peça à Funilaria</span>
          </button>
        </div>
      </div>

      {/* Added Funilaria Items List (Editable & Deletable) */}
      {items.length > 0 && (
        <div className="p-4 sm:px-6 sm:pb-6 pt-0 space-y-3 bg-[#12161F]">
          <div className="pt-3 border-t border-white/10">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-2.5">
              Itens de Funilaria no Orçamento ({items.length})
            </p>

            <div className="space-y-2.5">
              {items.map((item, idx) => {
                const rowTotal =
                  (Number(item.unitValue) || 0) * Math.max(1, Number(item.quantity) || 1);

                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-[#161A23] border border-white/10 space-y-3"
                  >
                    {/* Header line: Part name + Total + Delete */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#22D3EE]">
                          {String(idx + 1).padStart(2, '0')} · {item.categoryLabel}
                        </span>
                        <h3 className="font-display text-sm sm:text-base font-bold text-[#F4F4F5]">
                          {item.partName}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-num text-sm sm:text-base font-extrabold text-[#E7C86A]">
                          {formatBRL(rowTotal)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          aria-label={`Excluir ${item.partName}`}
                          title="Excluir item de funilaria"
                          className="min-h-[40px] min-w-[40px] rounded-lg border border-white/10 bg-[#0C0E13] text-[#A1A1AA] hover:text-red-400 hover:border-red-500/40 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Inline editable service types */}
                    <div className="flex flex-wrap gap-1.5">
                      {FUNILARIA_SERVICE_TYPES.map((srv) => {
                        const active = item.serviceTypes.includes(srv);
                        return (
                          <button
                            key={srv}
                            type="button"
                            onClick={() => handleToggleItemService(item, srv)}
                            className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#1E2534] border-[#D4AF37]/70 text-[#E7C86A]'
                                : 'bg-[#0C0E13] border-white/10 text-[#71717A] hover:text-[#D4D4D8]'
                            }`}
                          >
                            {srv}
                          </button>
                        );
                      })}
                    </div>

                    {/* Inline editable Damage description & Level */}
                    <div className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr] gap-2">
                      <input
                        type="text"
                        value={item.damageDescription || ''}
                        onChange={(e) =>
                          handleUpdateItem(item.id, { damageDescription: e.target.value })
                        }
                        placeholder="Descrição do dano..."
                        aria-label={`Descrição do dano para ${item.partName}`}
                        className="w-full min-h-[36px] px-2.5 text-xs bg-[#0C0E13] border border-white/10 rounded-lg text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-[#D4AF37]"
                      />

                      <div className="grid grid-cols-3 gap-1">
                        {FUNILARIA_DAMAGE_LEVELS.map((lvl) => {
                          const active = item.damageLevel === lvl;
                          return (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() =>
                                handleUpdateItem(item.id, {
                                  damageLevel: active ? '' : lvl,
                                })
                              }
                              className={`min-h-[36px] px-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#1E2534] border-[#22D3EE]/70 text-[#22D3EE]'
                                  : 'bg-[#0C0E13] border-white/10 text-[#71717A] hover:text-white'
                              }`}
                            >
                              {lvl}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Inline editable Qty, Unit Value & Notes */}
                    <div className="grid grid-cols-1 sm:grid-cols-[130px_165px_1fr] gap-2.5">
                      <div className="flex items-center justify-between gap-1 px-2 py-1 rounded-lg bg-[#0C0E13] border border-white/10">
                        <span className="text-[10px] font-bold uppercase text-[#A1A1AA]">Qtd:</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateItem(item.id, {
                                quantity: Math.max(1, item.quantity - 1),
                              })
                            }
                            aria-label="Diminuir quantidade do item"
                            className="w-7 h-7 rounded bg-[#161A23] text-[#E4E4E7] flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center font-mono-num text-xs font-bold text-white">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateItem(item.id, { quantity: item.quantity + 1 })
                            }
                            aria-label="Aumentar quantidade do item"
                            className="w-7 h-7 rounded bg-[#161A23] text-[#E4E4E7] flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="relative flex items-center">
                        <span className="absolute left-2.5 text-xs font-bold text-[#D4AF37] pointer-events-none">
                          R$
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={item.unitValueInput}
                          onChange={(e) => handleItemValueChange(item.id, e.target.value)}
                          onBlur={() => handleItemValueBlur(item)}
                          placeholder="0,00"
                          aria-label={`Valor unitário para ${item.partName}`}
                          className="w-full min-h-[38px] pl-8 pr-2.5 text-right font-mono-num text-xs sm:text-sm font-bold text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/10 rounded-lg focus:outline-none focus:border-[#D4AF37]"
                        />
                      </div>

                      <input
                        type="text"
                        value={item.notes}
                        onChange={(e) => handleUpdateItem(item.id, { notes: e.target.value })}
                        placeholder="Observações da peça..."
                        aria-label={`Observações para ${item.partName}`}
                        className="w-full min-h-[38px] px-2.5 text-xs sm:text-sm text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/10 rounded-lg focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
