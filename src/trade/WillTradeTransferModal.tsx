import {
  ArrowDownUp,
  CheckCircle2,
  Loader2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import React, {useEffect, useState} from 'react';
import {GOGXBrokerLogo} from '../components/GOGXBrokerLogo';
import {
  WILL_FOLLOWTHROUGH_CONTENT,
  WILL_MODAL_OVERSHOOT_VARIANTS,
  WILL_SPRING_SNAPPY,
  WILL_TAP_BUTTON,
  WILL_TAP_TRANSITION,
} from '../lib/willMotion';
import {formatUsdMoney} from './tradeTypes';

interface WillTradeTransferModalProps {
  open: boolean;
  isDemo: boolean;
  internalTransfersEnabled?: boolean;
  walletLabel?: string;
  tradingLabel?: string;
  initialDirection?: 'to_trading' | 'to_wallet';
  walletBalanceUsd: number;
  tradingBalanceUsd: number;
  onClose: () => void;
  onExecuteTransfer: (
    direction: 'to_trading' | 'to_wallet',
    amountUsd: number,
  ) => Promise<void>;
}

export const WillTradeTransferModal: React.FC<WillTradeTransferModalProps> = ({
  open,
  isDemo,
  internalTransfersEnabled = true,
  walletLabel = 'GOGX Dashboard Wallet',
  tradingLabel = 'WILL# Account',
  initialDirection = 'to_trading',
  walletBalanceUsd,
  tradingBalanceUsd,
  onClose,
  onExecuteTransfer,
}) => {
  const submitGuard=React.useRef(false);
  const [direction, setDirection] = useState<'to_trading' | 'to_wallet'>(
    initialDirection,
  );
  const [amountRaw, setAmountRaw] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDirection(initialDirection);
      setError(null);
      setDoneMsg(null);
    }
  }, [open, initialDirection]);

  const available =
    direction === 'to_trading' ? walletBalanceUsd : tradingBalanceUsd;
  const amountNum = Number(amountRaw) || 0;

  const setPercent = (pct: number) => {
    const val = Math.floor(available * pct * 100) / 100;
    setAmountRaw(val > 0 ? val.toFixed(2) : '');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || submitGuard.current) return;
    if (!(amountNum >= 0.01)) {
      setError('Enter an amount greater than or equal to $0.01 USD.');
      return;
    }
    if (amountNum > available + 0.0001) {
      setError('Insufficient balance in source account.');
      return;
    }
    submitGuard.current=true;
    setSubmitting(true);
    setError(null);
    try {
      await onExecuteTransfer(direction, amountNum);
      setDoneMsg(
        `Instant transfer of ${formatUsdMoney(amountNum)} USD completed (0% fee).`,
      );
      setAmountRaw('');
      window.setTimeout(() => {
        setDoneMsg(null);
        onClose();
      }, 1150);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to complete transfer.',
      );
    } finally {
      submitGuard.current=false;
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.18}}
          onClick={() => !submitting && onClose()}
          className="fixed inset-0 z-[90] bg-black/52 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="GOGX Internal Transfer"
        >
          <motion.div
            variants={WILL_MODAL_OVERSHOOT_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] rounded-[24px] bg-[rgba(12,12,14,0.84)] backdrop-blur-[16px] border border-white/[0.08] p-6 shadow-[0_32px_90px_-16px_rgba(0,0,0,0.92)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <GOGXBrokerLogo size="sm" />
                <div>
                  <h2 className="text-base font-bold text-white leading-tight">
                    Internal Transfer
                  </h2>
                  <p className="text-xs text-[#60A5FA] font-semibold">
                    Instant · 0% Fee {isDemo ? '· Demo Mode' : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[#A1A1AA] hover:text-white flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {doneMsg ? (
              <div className="py-10 text-center space-y-3">
                <div className="w-14 h-14 mx-auto rounded-full bg-[#1D4ED8]/20 border border-[#3B82F6]/45 flex items-center justify-center text-[#60A5FA]">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <p className="text-sm font-semibold text-white">{doneMsg}</p>
              </div>
            ) : (
              <motion.form
                variants={WILL_FOLLOWTHROUGH_CONTENT}
                initial="initial"
                animate="animate"
                onSubmit={(e) => void handleSubmit(e)}
                className="mt-5 space-y-4"
              >
                {/* Pocket Route Selector */}
                <div className="relative space-y-2">
                  <div className="rounded-2xl bg-[#0A0F1D] border border-[#3B82F6]/30 px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-[#1D4ED8]/20 border border-[#3B82F6]/35 flex items-center justify-center text-[#60A5FA]">
                        {direction === 'to_trading' ? (
                          <Wallet className="w-4 h-4" />
                        ) : (
                          <TrendingUp className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <p className="text-[11px] text-[#A1A1AA]">From</p>
                        <p className="text-sm font-semibold text-white">
                          {direction === 'to_trading'
                            ? walletLabel
                            : tradingLabel}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#60A5FA] tabular-nums">
                      {formatUsdMoney(available)}
                    </span>
                  </div>

                  {/* Swap Direction Button */}
                  <div className="flex justify-center -my-3.5 relative z-10">
                    <motion.button
                      type="button"
                      whileTap={{scale: 0.88, rotate: 180}}
                      transition={WILL_SPRING_SNAPPY}
                      onClick={() => {
                        setDirection((d) =>
                          d === 'to_trading' ? 'to_wallet' : 'to_trading',
                        );
                        setAmountRaw('');
                        setError(null);
                      }}
                      className="w-9 h-9 rounded-full bg-[#060911] border border-[#3B82F6]/50 hover:border-[#3B82F6] text-[#60A5FA] flex items-center justify-center shadow-lg cursor-pointer"
                      aria-label="Swap transfer direction"
                    >
                      <ArrowDownUp className="w-4 h-4" />
                    </motion.button>
                  </div>

                  <div className="rounded-2xl bg-[#0A0F1D] border border-[#3B82F6]/30 px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-[#60A5FA]">
                        {direction === 'to_trading' ? (
                          <TrendingUp className="w-4 h-4" />
                        ) : (
                          <Wallet className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <p className="text-[11px] text-[#A1A1AA]">To</p>
                        <p className="text-sm font-semibold text-white">
                          {direction === 'to_trading'
                            ? tradingLabel
                            : walletLabel}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#A1A1AA] tabular-nums">
                      {formatUsdMoney(
                        direction === 'to_trading'
                          ? tradingBalanceUsd
                          : walletBalanceUsd,
                      )}
                    </span>
                  </div>
                </div>

                {/* Amount USD Input */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#A1A1AA]">Transfer amount</span>
                    <span className="font-mono text-[#E4E4E7] tabular-nums">
                      Available: {formatUsdMoney(available)} USD
                    </span>
                  </div>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono text-lg font-bold text-[#A1A1AA]">
                      $
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      value={amountRaw}
                      onChange={(e) => {
                        setAmountRaw(e.target.value);
                        setError(null);
                      }}
                      placeholder="0.00"
                      className="w-full h-13 rounded-2xl bg-[#000000] border border-[#3B82F6]/35 focus:border-[#3B82F6] pl-9 pr-16 font-mono text-xl font-bold text-white tabular-nums focus:outline-none"
                    />
                    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-[#71717A]">
                      USD
                    </span>
                  </div>

                  {/* Quick % Buttons */}
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      {label: '25%', pct: 0.25},
                      {label: '50%', pct: 0.5},
                      {label: '75%', pct: 0.75},
                      {label: 'MAX', pct: 1},
                    ].map((b) => (
                      <motion.button
                        key={b.label}
                        type="button"
                        whileTap={WILL_TAP_BUTTON}
                        transition={WILL_TAP_TRANSITION}
                        onClick={() => setPercent(b.pct)}
                        className="h-9 rounded-xl bg-[#0A0F1D] hover:bg-[#111B33] border border-[#3B82F6]/30 hover:border-[#3B82F6] text-xs font-mono font-semibold text-[#93C5FD] hover:text-white cursor-pointer transition-colors"
                      >
                        {b.label}
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Summary Strip */}
                <div className="rounded-xl bg-[#0A0F1D] border border-white/[0.08] px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span className="text-[#A1A1AA]">Internal WILL Fee</span>
                  <span className="font-mono font-bold text-[#60A5FA]">
                    $0.00 (0%)
                  </span>
                </div>

                {!internalTransfersEnabled && (
                  <div className="rounded-xl bg-amber-500/12 border border-amber-500/30 px-3.5 py-2.5 text-xs text-amber-200 text-center">
                    Internal transfers are currently paused in Will Wallet.
                  </div>
                )}

                {error && (
                  <p className="text-xs font-medium text-[#FB7185] text-center">
                    {error}
                  </p>
                )}

                <motion.button
                  type="submit"
                  whileTap={WILL_TAP_BUTTON}
                  transition={WILL_TAP_TRANSITION}
                  disabled={
                    !internalTransfersEnabled ||
                    submitting ||
                    !(amountNum > 0) ||
                    available <= 0
                  }
                  className="w-full h-12 rounded-2xl bg-gradient-to-r from-[#0047AB] via-[#1D4ED8] to-[#2563EB] hover:brightness-110 disabled:opacity-40 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_28px_-4px_rgba(29,78,216,0.55)]"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {!internalTransfersEnabled
                      ? 'Internal transfers paused'
                      : submitting
                        ? 'Transferring...'
                        : direction === 'to_trading'
                          ? 'Transfer to ' + tradingLabel
                          : 'Transfer to ' + walletLabel}
                  </span>
                </motion.button>
              </motion.form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

