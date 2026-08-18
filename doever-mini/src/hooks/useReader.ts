import Taro, { useDidShow, useDidHide, useRouter } from "@tarojs/taro";
import { useEffect, useRef, useState } from "react";
import type { Voice, SpeechTask } from "../types";
import { request } from "../utils/request";
import { cache } from "../utils/cache";
import { speech, toast, code } from "../utils/speech";
export function useReader() {
  const [voices, setVoices] = useState<Voice[]>([]);
  const [voice, setVoice] = useState(cache.get<string>("voice") || "male_calm");
  const [text, setText] = useState(cache.get<string>("draft") || "");
  const [web, setWeb] = useState(false);
  const [url, setUrl] = useState("");
  const image = useRouter().params.image === "1";
  const [photo, setPhoto] = useState("");
  const [transcript, setTranscript] = useState<string | null>(null);
  const [review, setReview] = useState(false);
  const [recognizing, setRecognizing] = useState(false);
  const [failure, setFailure] = useState("");
  const mounted = useRef(true);
  const source = image ? (transcript ?? "") : web ? url.trim() : text;
  const [semantic, setSemantic] = useState(
    cache.get<boolean>("semantic") ?? true,
  );
  const [terms, setTerms] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const player = useRef<Taro.InnerAudioContext | null>(null);
  function stop() {
    player.current?.stop();
    setPlaying(false);
  }
  useEffect(() => {
    const audio = Taro.createInnerAudioContext();
    player.current = audio;
    audio.onEnded(() => setPlaying(false));
    audio.onError(() => {
      setPlaying(false);
      toast("试听失败，请检查音色文件");
    });
    mounted.current = true;
    if (image) void Taro.setNavigationBarTitle({ title: "图片转语音" });
    return () => {
      mounted.current = false;
      audio.destroy();
    };
  }, []);
  useDidHide(stop);
  useDidShow(() => {
    setTerms(cache.get("terms") || {});
    if (!code()) {
      setError("请先在“我的”中填写个人访问码");
      return;
    }
    void speech<Voice[]>("voices")
      .then((data) => {
        setVoices(data);
        setError("");
      })
      .catch((e) => setError(e.message));
  });
  function change(value: string) {
    if (value.length > 2000) return toast("超过 2000 字，请分段导入");
    setText(value);
    cache.set("draft", value);
  }
  function preview() {
    const audio = player.current,
      v = voices.find((item) => item.id === voice);
    if (!v || !audio) return;
    if (playing) return stop();
    Taro.getBackgroundAudioManager().pause();
    audio.src = API_BASE_URL + v.previewUrl;
    audio.play();
    setPlaying(true);
  }
  async function choose(camera: boolean) {
    if (busy || recognizing) return;
    stop();
    try {
      const { tempFiles } = await Taro.chooseMedia({
        count: 1,
        mediaType: ["image"],
        sourceType: [camera ? "camera" : "album"],
        sizeType: ["compressed"],
      });
      const file = tempFiles[0];
      if (!file) return;
      let path = file.tempFilePath;
      if (file.size > 3145728)
        path = (await Taro.compressImage({ src: path, quality: 65 }))
          .tempFilePath;
      const info = await Taro.getImageInfo({ src: path });
      if (info.width * info.height > 16000000)
        return toast("图片分辨率过高，请裁剪后重试");
      if (
        transcript &&
        !(
          await Taro.showModal({
            title: "替换当前图片？",
            content: "更换后将清除当前识别稿和修改。",
            confirmText: "替换",
          })
        ).confirm
      )
        return;
      setPhoto(path);
      setTranscript(null);
      setFailure("");
    } catch (e) {
      if (!String((e as { errMsg?: string }).errMsg).includes("cancel"))
        toast("无法读取图片，请检查权限或换图");
    }
  }
  async function submit() {
    if (
      busy ||
      recognizing ||
      (!source.trim() && !(image && photo && transcript === null))
    )
      return;
    let content = source;
    if (image && transcript === null) {
      stop();
      setFailure("");
      setRecognizing(true);
      try {
        const fs = Taro.getFileSystemManager();
        const data = await new Promise<string>((resolve, reject) =>
          fs.readFile({
            filePath: photo,
            encoding: "base64",
            success: (res) => resolve(String(res.data)),
            fail: () => reject(Error("图片失效，请重新选择")),
          }),
        );
        if (data.length > 4194304) throw Error("图片大于 3 MB，请裁剪后重试");
        const result = await request<string>({
          url: "/tts/recognize",
          method: "POST",
          header: { "X-TTS-Code": code() },
          silent: true,
          timeout: 190000,
          data: { image: data },
        });
        if (!mounted.current) return;
        if (!result.data?.trim()) throw Error("未识别到文字，请换图");
        content = result.data;
        setTranscript(content);
        if (review) return;
      } catch (e) {
        setFailure((e as Error).message);
        return;
      } finally {
        setRecognizing(false);
      }
    }
    stop();
    setBusy(true);
    try {
      const task = await speech<SpeechTask>(web ? "web-tasks" : "tasks", {
        ...(web ? { url: source } : { text: content }),
        voiceId: voice,
        semanticEnabled: semantic,
        terms,
      });
      cache.set("voice", voice);
      cache.set("semantic", semantic);
      if (!web && !image) cache.remove("draft");
      if (!mounted.current) return;
      await Taro.redirectTo({
        url: image
          ? "/tts/player/index?id=" + encodeURIComponent(task.id) + "&play=1"
          : "/tts/history/index",
      }).catch(() => toast("已提交，请在最近任务查看"));
    } catch (e) {
      toast(e);
    } finally {
      setBusy(false);
    }
  }
  return {
    image,
    photo,
    choose,
    review,
    setReview,
    transcript,
    setTranscript,
    recognizing,
    failure,
    voices,
    voice,
    select: (id: string) => {
      stop();
      setVoice(id);
    },
    text,
    change,
    web,
    setWeb,
    url,
    setUrl,
    source,
    semantic,
    setSemantic,
    terms,
    error,
    busy,
    submit,
    preview,
    playing,
  };
}
