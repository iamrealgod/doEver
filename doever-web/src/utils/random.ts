const topics = {
  此刻: [
    "今天有哪个瞬间，你希望时间慢一点？",
    "如果给今天拍一张封面，你会把镜头对准哪里？",
    "今天听到的哪句话，还留在你心里？",
    "今天有哪件小事，比你想象中顺利？",
    "今天最想单曲循环的是哪段声音？",
    "今天有哪一刻，你觉得自己被理解了？",
    "如果用一种天气描述此刻的心情，会是什么？",
    "今天你为自己留出了哪几分钟？",
    "今天哪件普通的事，值得写进日记？",
    "今天什么时候，你忘了看手机？",
  ],
  回忆: [
    "小时候的家，有一种什么味道？",
    "哪张旧照片里的故事，你还没讲完？",
    "如果能再走一遍放学的路，你会在哪里停下？",
    "你曾经很珍惜、后来又弄丢了什么？",
    "哪句当年听不懂的话，现在忽然懂了？",
    "哪顿饭的滋味，你到现在还记得？",
    "最近一次鼓起勇气，是为了什么？",
    "你还记得第一次靠自己赚到的钱花在哪了吗？",
    "哪首歌能把你带回某个夏天？",
    "哪次意外的绕路，带来了特别的收获？",
  ],
  彼此: [
    "有谁的小习惯，悄悄变成了你的习惯？",
    "最近一次被人照顾，是怎样的场景？",
    "有哪声谢谢，你一直没有说出口？",
    "如果今天能和一位老朋友散步，你会约谁？",
    "有谁做过一件很小的事，却改变了你？",
    "最近一次和别人笑到停不下来，是因为什么？",
    "谁让你可以放心地沉默一会儿？",
    "哪一份礼物让你觉得，对方真的很懂你？",
    "最近你从一个陌生人身上学到了什么？",
    "你希望别人怎样记住与你相处的时光？",
  ],
  想象: [
    "如果明天多出一小时，你想怎么用？",
    "如果开一家只卖一样东西的小店，你会卖什么？",
    "如果能向十年后的自己提问，你最想知道什么？",
    "如果给自己的生活加一个快捷键，它会做什么？",
    "假如周末不用考虑路程，你想去哪儿散步？",
    "如果能把一段记忆装进瓶子，你会选哪一段？",
    "如果今天是一部电影的开头，下一幕会发生什么？",
    "如果不用担心结果，你最想尝试哪件事？",
    "假如你能设计一个新节日，大家会怎样庆祝？",
    "写给明年今天的自己，你想留下哪句话？",
  ],
};
export const themes = ["全部主题", ...Object.keys(topics)];
export const questions = Object.entries(topics).flatMap(([theme, group]) =>
  group.map((question) => ({ theme, question })),
);

export function draw(theme: string, seen: string[]) {
  const pool = questions.filter(
    (q) => theme === themes[0] || q.theme === theme,
  );
  const remaining = pool.filter((q) => !seen.includes(q.question));
  const choices = remaining.length
    ? remaining
    : pool.filter((q) => q.question !== seen.at(-1));
  const { question } = choices[Math.floor(Math.random() * choices.length)];
  return {
    question,
    seen: remaining.length ? [...seen, question] : [question],
  };
}
