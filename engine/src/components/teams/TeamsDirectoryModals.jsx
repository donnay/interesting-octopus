import React from 'react';
import { createPortal } from 'react-dom';
import { Crown, UserPlus, X } from 'lucide-react';
import GeminiKeyModal from '../GeminiKeyModal';

export default function TeamsDirectoryModals({
  selectedTeam,
  isInviteOpen,
  setIsInviteOpen,
  inviteEmail,
  setInviteEmail,
  inviteStatus,
  handleSendInvite,
  isTransferOpen,
  setIsTransferOpen,
  transferTargetUid,
  setTransferTargetUid,
  transferTargetEmail,
  setTransferTargetEmail,
  handleTransferOwnership,
  isKeyModalOpen,
  setIsKeyModalOpen,
  isFullImageOpen,
  setIsFullImageOpen
}) {
  return (
    <>
      {/* MODAL: INVITE PLAYER TO TEAM */}
      {isInviteOpen && (
        <div
          onClick={() => setIsInviteOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0a0f1d] border-2 border-cyan-500/60 rounded-3xl p-6 shadow-2xl relative space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h4 className="font-['Orbitron'] font-bold text-sm text-white flex items-center space-x-2">
                <UserPlus className="w-4 h-4 text-cyan-400" />
                <span>INVITE OPERATIVE TO SQUAD</span>
              </h4>
              <button
                type="button"
                onClick={() => setIsInviteOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs font-mono text-slate-400 leading-relaxed">
              Transmit an official squadron invitation to another Genesis player by email. When they sign in, they will be able to enlist their characters into <strong>{selectedTeam?.name}</strong>.
            </p>

            <form onSubmit={handleSendInvite} className="space-y-3">
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">
                  Recipient Email Address
                </label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="player@genesisrpg.com"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-sm focus:border-cyan-400"
                />
              </div>

              {inviteStatus && (
                <div className="p-2 bg-slate-950 border border-cyan-500/40 rounded-lg text-xs font-mono text-cyan-300">
                  {inviteStatus}
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsInviteOpen(false)}
                  className="px-4 py-2 bg-slate-900 border border-slate-700 text-slate-400 text-xs font-mono rounded-xl hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 text-black font-bold font-mono text-xs uppercase rounded-xl"
                >
                  Send Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: TRANSFER TEAM OWNERSHIP */}
      {isTransferOpen && (
        <div
          onClick={() => setIsTransferOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0a0f1d] border-2 border-amber-500/60 rounded-3xl p-6 shadow-2xl relative space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h4 className="font-['Orbitron'] font-bold text-sm text-white flex items-center space-x-2">
                <Crown className="w-4 h-4 text-amber-400" />
                <span>TRANSFER SQUAD OWNERSHIP</span>
              </h4>
              <button
                type="button"
                onClick={() => setIsTransferOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs font-mono text-slate-400 leading-relaxed">
              Transfer permanent ownership of <strong>{selectedTeam?.name}</strong> to another user. Only the new owner will be permitted to disband or re-transfer this squadron.
            </p>

            <form onSubmit={handleTransferOwnership} className="space-y-3">
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">
                  New Owner Firebase User ID (UID) <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={transferTargetUid}
                  onChange={(e) => setTransferTargetUid(e.target.value)}
                  placeholder="e.g. 5xG8... user uid"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-sm focus:border-amber-400"
                />
              </div>

              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">
                  New Owner Email (Optional)
                </label>
                <input
                  type="email"
                  value={transferTargetEmail}
                  onChange={(e) => setTransferTargetEmail(e.target.value)}
                  placeholder="newowner@genesisrpg.com"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-sm focus:border-amber-400"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTransferOpen(false)}
                  className="px-4 py-2 bg-slate-900 border border-slate-700 text-slate-400 text-xs font-mono rounded-xl hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-amber-600 to-yellow-600 text-black font-bold font-mono text-xs uppercase rounded-xl"
                >
                  Confirm Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Gemini API Key Configuration Modal */}
      <GeminiKeyModal
        isOpen={isKeyModalOpen}
        onClose={() => setIsKeyModalOpen(false)}
      />

      {/* Full-Screen Team Group Image Modal */}
      {isFullImageOpen && selectedTeam && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-hidden animate-fade-in"
          onClick={() => setIsFullImageOpen(false)}
        >
          <div
            className="relative max-w-5xl w-full max-h-[92vh] flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setIsFullImageOpen(false)}
              className="absolute -top-10 sm:-top-12 right-0 sm:right-2 p-2 text-slate-400 hover:text-white bg-slate-900/80 border border-slate-700/80 rounded-full transition-colors z-20 cursor-pointer shadow-lg"
              title="Close image view"
            >
              <X className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
            <div className="relative rounded-2xl overflow-hidden border-2 border-cyan-500/60 shadow-[0_0_50px_rgba(6,182,212,0.25)] bg-slate-950 flex flex-col items-center">
              <img
                src={selectedTeam.imageUrl || '/images/Genesislogo1.webp'}
                alt={selectedTeam.name}
                className="max-h-[80vh] w-auto max-w-full object-contain select-none"
                onError={(e) => {
                  e.target.src = '/images/Genesislogo1.webp';
                }}
              />
              <div className="w-full bg-slate-950/95 border-t border-slate-800/80 px-4 py-2.5 flex items-center justify-between text-xs font-mono text-cyan-300">
                <span className="font-bold tracking-wide truncate max-w-[70%]">
                  {selectedTeam.name}
                </span>
                <span className="text-slate-400 text-[11px] shrink-0">
                  {selectedTeam.members?.length || 0} Operatives
                </span>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
