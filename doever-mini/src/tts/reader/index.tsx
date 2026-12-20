import { ToolTextarea } from "../../components/ToolField";
import { useToolShare } from "../../hooks/useToolShare";
import Taro from "@tarojs/taro";
import { Button, Image, View, Text, Switch } from "@tarojs/components";
import { Bars, Icon } from "../../components/Ui";
import PersonalAccess from "../../components/PersonalAccess";
import { useReader } from "../../hooks/useReader";
import { allTasks, toast } from "../../utils/speech";
import "./index.css";

const browserUrl = WEB_BASE_URL.replace(/\/+$/, "") + "/voice/";
function copy(data: string) {
  void Taro.setClipboardData({ data }).catch(() => toast("复制失败，请重试"));
}

export default function Reader() {
  useToolShare("voice");
  const r = useReader();
  const locked = r.busy || r.recognizing;
  async function importFile() {
    try {
      const { tempFiles } = await Taro.chooseMessageFile({
        count: 1,
        type: "file",
        extension: ["txt", "md"],
      });
      const file = tempFiles[0];
      if (file.size > 16000) return toast("文件太大，请分段导入");
      Taro.getFileSystemManager().readFile({
        filePath: file.path,
        encoding: "utf8",
        success: (res) => r.change(String(res.data)),
        fail: () => toast("请使用 UTF-8 文本文件"),
      });
    } catch (e) {
      if (!String((e as { errMsg?: string }).errMsg).includes("cancel"))
        toast("请选择 TXT 或 Markdown 文件");
    }
  }
  return (
    <View className={"reader" + (r.local || !r.voice ? "" : " with-dock")}>
      {!r.image && !r.web && (
        <View className="grid modes">
          <Button
            className={r.local ? "" : "chosen"}
            disabled={locked}
            onClick={() => r.mode(false)}
          >
            千问云端
            <Text>个人访问码 · MP3</Text>
          </Button>
          <Button
            className={r.local ? "chosen" : ""}
            disabled={locked}
            onClick={() => r.mode(true)}
          >
            本地朗读
            <Text>免码 · 浏览器</Text>
          </Button>
        </View>
      )}
      {r.image ? (
        <View className="panel pad">
          <View className="row">
            <Text className="strong">
              {r.transcript !== null ? "校对朗读稿" : "拍下文字，听它读出来"}
            </Text>
            {r.transcript !== null && (
              <Text
                className="link"
                onClick={() => void Taro.setClipboardData({ data: r.source })}
              >
                复制
              </Text>
            )}
          </View>
          {r.photo ? (
            <View
              className={"photo " + (r.recognizing ? "scanning" : "")}
              onClick={() => void Taro.previewImage({ urls: [r.photo] })}
            >
              <Image mode="aspectFit" src={r.photo} />
              <Text>查看原图</Text>
            </View>
          ) : (
            <View className="photo guide">
              <View className="scan" />
              <Text>对齐书页或截图，避开反光和阴影</Text>
            </View>
          )}
          {r.recognizing ? (
            <View className="strong">正在识别文字，请留在此页…</View>
          ) : (
            <View className="grid picks">
              <Button disabled={r.busy} onClick={() => r.choose(true)}>
                {r.photo ? "重新拍摄" : "拍照"}
              </Button>
              <Button disabled={r.busy} onClick={() => r.choose(false)}>
                {r.photo ? "更换图片" : "从相册选择"}
              </Button>
            </View>
          )}
          {r.failure && <View className="ocr-error">{r.failure}</View>}
          {r.transcript !== null ? (
            <>
              <ToolTextarea
                className="source"
                disabled={locked}
                maxlength={2000}
                value={r.transcript}
                onInput={(e) => r.setTranscript(e.detail.value)}
              />
              <View className="row hint">
                <Text>可直接修改识别结果</Text>
                <Text>{r.source.length} / 2000</Text>
              </View>
            </>
          ) : (
            <>
              <View className="row review">
                <Text>朗读前先校对</Text>
                <Switch
                  disabled={r.recognizing || r.busy}
                  checked={r.review}
                  color="#ff5c00"
                  onChange={(e) => r.setReview(e.detail.value)}
                />
              </View>
              <View className="hint">
                单张 JPG / PNG，最大 3 MB，最多 2000
                字。图片发至百炼识别，生成后文字和音频保存在历史中。
              </View>
            </>
          )}
        </View>
      ) : (
        <View className="panel pad">
          <View className="row">
            <Text className="strong">
              {r.web ? "公开文章链接" : "朗读原文"}
            </Text>
            {!r.web && !r.text && (
              <Text
                className="link"
                onClick={() =>
                  r.change(
                    "风吹过山谷，带来松针的清香。沿着小路再走一会儿，就能看到海。",
                  )
                }
              >
                填入示例
              </Text>
            )}
            {r.web && (
              <Text className="link" onClick={() => r.setWeb(!r.web)}>
                {r.web ? "切换到文字" : "网页转语音"}
              </Text>
            )}
          </View>
          {r.web && (
            <View className="hint">
              DeepSeek
              将公开静态文章整理为中文讲稿并直接合成。链接和讲稿会保存在历史记录中。
            </View>
          )}
          <ToolTextarea
            key={r.web ? "url" : "text"}
            className={r.web ? "source url-source" : "source"}
            maxlength={r.web ? 2048 : 2000}
            disabled={locked}
            value={r.web ? r.url : r.text}
            placeholder={
              r.web ? "粘贴 https://… 文章链接" : "粘贴题目、解析或想听的文字…"
            }
            onInput={(e) =>
              r.web ? r.setUrl(e.detail.value) : r.change(e.detail.value)
            }
          />
          <View className={"row actions" + (locked ? " locked" : "")}>
            <View
              className="inline"
              onClick={() =>
                Taro.getClipboardData({
                  success: (res) =>
                    r.web ? r.setUrl(res.data) : r.change(res.data),
                  fail: () => toast("无法读取剪贴板"),
                })
              }
            >
              <Icon name="copy" />
              粘贴
            </View>
            {!r.web && (
              <>
                <View className="inline" onClick={importFile}>
                  <View className="upload">
                    <Icon name="download" />
                  </View>
                  导入
                </View>
                <Text className="count">{r.text.length} / 2000</Text>
              </>
            )}
          </View>
        </View>
      )}
      {r.local ? (
        <View className="browser">
          <View className="section">浏览器中文朗读</View>
          <View className="note">
            小程序无法直接调用系统朗读。先在浏览器打开下方网址，再回来复制稿件。部分系统音色需要联网。
          </View>
          <Text selectable>{browserUrl}</Text>
          <Button className="primary" onClick={() => copy(browserUrl)}>
            复制朗读网址
          </Button>
          <Button disabled={!r.text.trim()} onClick={() => copy(r.text)}>
            复制稿件
          </Button>
        </View>
      ) : (
        <>
          <PersonalAccess access={r.access} disabled={locked} onExit={r.exit} />
          {r.voice && (
            <View className={locked ? "locked" : ""}>
              <View className="row section">
                <Text>声音角色</Text>
                <Text className="link" onClick={allTasks}>
                  历史任务 ›
                </Text>
              </View>
              <View className="roles">
                {r.voices.map((v) => {
                  const selected = r.voice.id === v.id;
                  const playing = selected && r.playing;
                  return (
                    <View
                      key={v.id}
                      className={"voice row" + (selected ? " picked" : "")}
                    >
                      <View
                        className="role grow inline"
                        onClick={() => r.select(v.id)}
                      >
                        <View className="groove" />
                        <View className="grow">
                          <View className="strong">
                            {v.name}
                            {selected && <Text> 已选</Text>}
                          </View>
                          <View className="hint">{v.description}</View>
                        </View>
                      </View>
                      <Button
                        className="preview"
                        ariaLabel={(playing ? "停止试听" : "试听") + v.name}
                        onClick={() => r.preview(v.id)}
                        disabled={locked}
                      >
                        <View className={playing ? "square" : "triangle"} />
                        {playing ? "停止" : "试听"}
                      </Button>
                    </View>
                  );
                })}
              </View>
              <View
                className="row task"
                onClick={() => Taro.navigateTo({ url: "/tts/terms/index" })}
              >
                <Text className="strong">术语读音</Text>
                <View className="inline hint">
                  {Object.keys(r.terms).length} 个词 <Icon name="right" />
                </View>
              </View>
            </View>
          )}
          {r.voice && (
            <View className="dock">
              {r.error && <View className="ocr-error">{r.error}</View>}
              <View className="hint">
                稿件将发送至百炼合成，原文和音频保存在历史中。
              </View>
              <Button
                className="primary"
                disabled={
                  r.access.checking ||
                  (r.image && r.transcript === null
                    ? !r.photo
                    : !r.source.trim()) ||
                  r.busy ||
                  r.recognizing
                }
                loading={r.busy || r.recognizing}
                onClick={r.submit}
              >
                <Bars />
                {r.recognizing
                  ? "正在识别"
                  : r.busy
                    ? "提交中"
                    : !r.image
                      ? "生成或复用 · " + r.voice.name
                      : r.transcript !== null
                        ? "生成并播放"
                        : r.review
                          ? "识别文字"
                          : "识别并朗读"}
              </Button>
            </View>
          )}
        </>
      )}
    </View>
  );
}
