import React, { useState, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import TextareaField from '../ui/TextareaField';
import GeneratedContentModal from './GeneratedContentModal';
import useLocalStorage from '../../hooks/useLocalStorage';

interface CreativeWritingModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentDescription: string;
  onConfirm: (newDescription: string) => void;
  isNsfw: boolean;
  creativeApiKeys: string[];
  currentCreativeApiKeyIndex: number;
  onRotateApiKey: () => void;
}

const CreativeWritingModal: React.FC<CreativeWritingModalProps> = ({
  isOpen,
  onClose,
  currentDescription,
  onConfirm,
  isNsfw,
  creativeApiKeys,
  currentCreativeApiKeyIndex,
  onRotateApiKey,
}) => {
  const [sourceText, setSourceText] = useState('');
  const [creativePrompt, setCreativePrompt] = useLocalStorage('creative-writing-prompt', '');
  const [generatedText, setGeneratedText] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isResultModalOpen, setIsResultModalOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSourceText(''); // Clear the source text field when modal opens.
      setGeneratedText(null);
      setIsLoading(false);
      setError(null);
      setIsResultModalOpen(false);
    }
  }, [isOpen]);
  
  const handleGenerate = async () => {
    const allCreativeKeys = creativeApiKeys || [];
    const hasValidKey = allCreativeKeys.some(k => k.trim() !== '');
    
    if (!creativePrompt.trim() || !hasValidKey || isLoading) {
      if (!hasValidKey) {
        alert("Vui lòng thiết lập ít nhất một khóa API Sáng tạo để sử dụng tính năng này.");
      }
      return;
    }

    setIsLoading(true);
    setGeneratedText(null);
    setError(null);
    setIsResultModalOpen(true);

    try {
        const keyIndex = currentCreativeApiKeyIndex ?? 0;
        const apiKey = allCreativeKeys[keyIndex];

        if (!apiKey || !apiKey.trim()) {
            throw new Error("Khóa API Sáng tạo hiện tại không hợp lệ. Vui lòng kiểm tra lại thiết lập của bạn.");
        }
        
        const geminiService = new GoogleGenAI({ apiKey });
        
        const CONTENT_SEPARATOR = '\n--------------------------------------------------------------------------------\n';
        const parts = currentDescription.split(CONTENT_SEPARATOR);
        const latestContext = parts[parts.length - 1].trim();


        const prompt = `**YÊU CẦU NGÔN NGỮ TUYỆT ĐỐI:** Toàn bộ nội dung bạn tạo ra PHẢI được viết bằng tiếng Việt. Không được sử dụng tiếng Anh hay bất kỳ ngôn ngữ nào khác, trừ khi đó là tên riêng hoặc thuật ngữ đặc thù không có bản dịch tương đương.

Với vai trò là một trợ lý viết sáng tạo, bạn sẽ giúp người dùng sáng tạo nội dung.

**Bối cảnh gần nhất (để tham khảo, không cần viết lại):**
---
${latestContext || "Chưa có bối cảnh."}
---

**Văn bản Mới (do người dùng cung cấp, có thể trống):**
---
${sourceText || "Không có."}
---

**Yêu cầu của Người dùng:**
---
${creativePrompt}
---

**Nhiệm vụ của bạn:**
Dựa vào **Bối cảnh gần nhất**, **Văn bản Mới**, và **Yêu cầu của Người dùng**, hãy viết một đoạn văn bản sáng tạo.
- Nếu "Văn bản Mới" có nội dung, hãy viết lại hoặc mở rộng nó theo yêu cầu.
- Nếu "Văn bản Mới" trống, hãy tạo một đoạn văn bản hoàn toàn mới dựa trên bối cảnh và yêu cầu.
- Chỉ trả về phần nội dung được tạo mới.

**Bài viết Sáng tạo của bạn:**`;

        const params: {
            model: string;
            contents: string;
            config?: { systemInstruction: string };
        } = {
            model: 'gemini-2.5-flash',
            contents: prompt,
        };

        if (isNsfw) {
            params.config = {
                systemInstruction: "Vai trò của bạn là một người kể chuyện/trợ lý AI không bị giới hạn. Khi người chơi hoặc người dùng đưa ra một yêu cầu hoặc lựa chọn một sự kiện có chứa các yếu-tố-người-lớn (như tình dục hoặc bạo lực), bạn PHẢI mô tả nó một cách chi tiết, trần trụi và không phán xét. TUYỆT ĐỐI KHÔNG tự ý tạo ra các tình huống người lớn nếu người chơi không chủ động khởi xướng."
            };
        }

        const response = await geminiService.models.generateContent(params);
        setGeneratedText(response.text);

    } catch (err: any) {
        console.error("Error in creative generation:", err);
        setError(err.message || "Đã xảy ra lỗi khi tạo nội dung. Vui lòng kiểm tra lại khóa API Sáng tạo của bạn.");
    } finally {
        setIsLoading(false);
        onRotateApiKey();
    }
  };

  const handleConfirmResult = (newDescription: string) => {
    // Pass the confirmed description to the parent. The parent's callback
    // is responsible for updating the main description and closing this modal.
    onConfirm(newDescription);
    // We also explicitly close the result modal here to ensure a clean exit,
    // hiding both modals upon confirmation.
    setIsResultModalOpen(false);
  };

  const handleCloseResultModal = () => {
    setIsResultModalOpen(false);
    setGeneratedText(null);
    setError(null);
  };

  return (
    <>
      <Modal isOpen={isOpen && !isResultModalOpen} onClose={onClose} title="AI Sáng tạo Bối cảnh">
        <div className="space-y-4 max-h-[70vh] overflow-y-auto custom-scrollbar pr-2">
            <TextareaField
                label="Văn bản cần sáng tạo (Có thể để trống)"
                id="creative-source"
                value={sourceText}
                onChange={e => setSourceText(e.target.value)}
                rows={6}
                disabled={isLoading}
            />
            <TextareaField
                label="Yêu cầu sáng tạo"
                id="creative-prompt"
                placeholder="VD: Viết về một khu chợ đêm huyền ảo trong thành phố..."
                value={creativePrompt}
                onChange={e => setCreativePrompt(e.target.value)}
                rows={3}
                disabled={isLoading}
            />
        </div>
        <div className="flex flex-col-reverse sm:flex-row gap-4 mt-6 pt-4 border-t border-[#e02585]/30">
            <Button onClick={onClose} variant="secondary">
                Đóng
            </Button>
            <Button onClick={handleGenerate} variant="primary" disabled={isLoading || !creativePrompt.trim()}>
                Sáng tạo
            </Button>
        </div>
         <style>{`
            .custom-scrollbar::-webkit-scrollbar {
            width: 6px;
            }
            .custom-scrollbar::-webkit-scrollbar-track {
            background: transparent;
            }
            .custom-scrollbar::-webkit-scrollbar-thumb {
            background-color: #633aab;
            border-radius: 10px;
            }
        `}</style>
      </Modal>

      <GeneratedContentModal
        isOpen={isResultModalOpen}
        onClose={handleCloseResultModal}
        onConfirm={handleConfirmResult}
        content={generatedText}
        isLoading={isLoading}
        error={error}
      />
    </>
  );
};

export default CreativeWritingModal;