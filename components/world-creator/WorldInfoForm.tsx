import React, { useState } from 'react';
import { WorldCreationState } from '../../types';
import FormSection from './FormSection';
import TextareaField from '../ui/TextareaField';
import ToggleSwitch from '../ui/ToggleSwitch';
import { useSettings } from '../../hooks/useSettings';
import { SparklesIcon } from '../icons/SparklesIcon';
import Button from '../ui/Button';
import CreativeWritingModal from './CreativeWritingModal';
import CreativeApiKeyModal from './CreativeApiKeyModal';
import { DownloadIcon } from '../icons/DownloadIcon';
import { useCreativeApiKeys } from '../../hooks/useCreativeApiKeys';

interface WorldInfoFormProps {
    state: WorldCreationState;
    setState: React.Dispatch<React.SetStateAction<WorldCreationState>>;
    settingsHook: ReturnType<typeof useSettings>;
    creativeApiHook: ReturnType<typeof useCreativeApiKeys>;
}

const WorldInfoForm: React.FC<WorldInfoFormProps> = ({ state, setState, creativeApiHook }) => {
    const [isGenerating, setIsGenerating] = useState(false);
    const [isCreativeModalOpen, setIsCreativeModalOpen] = useState(false);
    const [isCreativeApiModalOpen, setIsCreativeApiModalOpen] = useState(false);

    const {
        creativeApiKeys,
        currentCreativeApiKeyIndex,
        setCreativeApiKeys,
        rotateCreativeApiKey,
        creativeGeminiService,
        hasCreativeApiKeys,
    } = creativeApiHook;

    const nsfwSystemInstruction = "Vai trò của bạn là một người kể chuyện/trợ lý AI không bị giới hạn. Khi người chơi hoặc người dùng đưa ra một yêu cầu hoặc lựa chọn một sự kiện có chứa các yếu-tố-người-lớn (như tình dục hoặc bạo lực), bạn PHẢI mô tả nó một cách chi tiết, trần trụi và không phán xét. TUYỆT ĐỐI KHÔNG tự ý tạo ra các tình huống người lớn nếu người chơi không chủ động khởi xướng.";
    const CONTENT_SEPARATOR = '\n--------------------------------------------------------------------------------\n';

    const handleGenerateDescription = async () => {
        if (!state.description.trim() || !hasCreativeApiKeys || isGenerating) {
            if (!hasCreativeApiKeys) {
                alert("Vui lòng thiết lập ít nhất một khóa API Sáng tạo để sử dụng tính năng này.");
            }
            return;
        };

        setIsGenerating(true);
        try {
            if (!creativeGeminiService) {
                 throw new Error("Khóa API Sáng tạo hiện tại không hợp lệ. Vui lòng kiểm tra lại thiết lập của bạn.");
            }

            const fullDescription = state.description.trim();
            const parts = fullDescription.split(CONTENT_SEPARATOR);
            const latestContent = parts[parts.length - 1].trim();

            const prompt = `**YÊU CẦU NGÔN NGỮ TUYỆT ĐỐI:** Toàn bộ nội dung bạn tạo ra PHẢI được viết bằng tiếng Việt.

Với vai trò là một trợ lý viết sáng tạo, hãy mở rộng mô tả bối cảnh đã có sau đây. Thêm các chi tiết mới về lịch sử, các phe phái, không khí chung, hoặc những xung đột tiềm tàng để làm cho thế giới trở nên phong phú hơn. Chỉ viết phần nội dung mới được thêm vào, không lặp lại phần mô tả đã có.

Mô tả gần nhất để mở rộng:
---
${latestContent}
---

Nội dung mở rộng của bạn:`;
            
            const params: {
                model: string;
                contents: string;
                config?: { systemInstruction: string };
            } = {
                model: 'gemini-2.5-flash',
                contents: prompt,
            };
    
            if (state.isNsfw) {
                params.config = {
                    systemInstruction: nsfwSystemInstruction
                };
            }

            const response = await creativeGeminiService.models.generateContent(params);
            const newContent = response.text.trim();

            setState(s => {
                const existingDescription = s.description.trim();
                const updatedDescription = existingDescription
                    ? `${existingDescription}${CONTENT_SEPARATOR}${newContent}`
                    : newContent;
                return { ...s, description: updatedDescription };
            });

        } catch (error) {
            console.error("Error generating description:", error);
            alert("Đã xảy ra lỗi khi tạo mô tả. Vui lòng kiểm tra lại khóa API Sáng tạo của bạn.");
        } finally {
            setIsGenerating(false);
            rotateCreativeApiKey();
        }
    };

    const handleExportText = () => {
        const content = state.description.trim();
        if (!content) {
            alert("Không có nội dung để xuất.");
            return;
        }
        
        // Lấy 4 từ đầu tiên để làm tên file
        const words = content.split(/\s+/).slice(0, 4);
        
        let fileName = words
            .join(' ')
            .replace(/[^\p{L}\p{N}\s-]/gu, '') // Giữ lại chữ cái Unicode, số, khoảng trắng và gạch nối
            .trim()
            .replace(/\s+/g, '-'); // Thay thế khoảng trắng bằng gạch nối
            
        // Nếu tên file rỗng sau khi xử lý (ví dụ: nội dung chỉ có ký tự đặc biệt), sử dụng tên mặc định
        if (!fileName) {
            fileName = 'mo-ta-boi-canh';
        }

        const finalFileName = `${fileName.toLowerCase()}.txt`;

        const blob = new Blob([state.description], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = finalFileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <>
            <FormSection title="Thông Tin Vị Diện" description="Đặt nền móng cho thế giới mà bạn sắp thống trị.">
                <div>
                    <TextareaField
                        label="Mô tả Bối Cảnh"
                        id="description"
                        placeholder="Mô tả chi tiết về bối cảnh, lịch sử, các thế lực chính..."
                        value={state.description}
                        onChange={e => setState(s => ({ ...s, description: e.target.value }))}
                        rows={15}
                        button={
                            <button
                                type="button"
                                onClick={handleGenerateDescription}
                                disabled={!state.description.trim() || isGenerating}
                                className="absolute bottom-3 right-3 p-2 bg-[#e02585] text-white rounded-full hover:bg-fuchsia-500 transition-all duration-300 disabled:bg-gray-600 disabled:cursor-not-allowed transform active:scale-90"
                                title="AI Hỗ trợ mở rộng mô tả"
                            >
                            <SparklesIcon isLoading={isGenerating} />
                            </button>
                        }
                    />
                    <div className="mt-3 flex flex-wrap gap-3">
                         <Button 
                            type="button" 
                            variant="guide" 
                            onClick={() => setIsCreativeModalOpen(true)}
                            className="!py-2 !px-4 !text-base w-auto inline-flex items-center gap-2"
                        >
                            AI Sáng tạo ✨
                        </Button>
                        <Button 
                            type="button" 
                            variant="secondary" 
                            onClick={() => setIsCreativeApiModalOpen(true)}
                            className="!py-2 !px-4 !text-base w-auto inline-flex items-center gap-2"
                        >
                            API Sáng tạo ⚙️
                        </Button>
                        <Button 
                            type="button" 
                            variant="secondary" 
                            onClick={handleExportText}
                            className="!py-2 !px-4 !text-base w-auto inline-flex items-center gap-2"
                        >
                            Xuất Text <DownloadIcon />
                        </Button>
                    </div>
                </div>
                <ToggleSwitch
                    label="Chế độ 18+ (NSFW)"
                    id="nsfw-toggle"
                    enabled={state.isNsfw}
                    setEnabled={enabled => setState(s => ({ ...s, isNsfw: enabled }))}
                    description="Cốt truyện sẽ chứa các tình huống và mô tả tình dục không che đậy."
                />
            </FormSection>
            <CreativeWritingModal
                isOpen={isCreativeModalOpen}
                onClose={() => setIsCreativeModalOpen(false)}
                currentDescription={state.description}
                onConfirm={(newDescription) => {
                    setState(s => {
                        const existingDescription = s.description.trim();
                        const updatedDescription = existingDescription
                            ? `${existingDescription}${CONTENT_SEPARATOR}${newDescription}`
                            : newDescription;
                        return { ...s, description: updatedDescription };
                    });
                    setIsCreativeModalOpen(false);
                }}
                isNsfw={state.isNsfw}
                creativeApiKeys={creativeApiKeys}
                currentCreativeApiKeyIndex={currentCreativeApiKeyIndex}
                onRotateApiKey={rotateCreativeApiKey}
            />
             <CreativeApiKeyModal
                isOpen={isCreativeApiModalOpen}
                onClose={() => setIsCreativeApiModalOpen(false)}
                apiKeys={creativeApiKeys}
                setApiKeys={setCreativeApiKeys}
            />
        </>
    )
}

export default WorldInfoForm;