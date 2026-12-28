# 真人同牌数据说明

真人同牌使用 Zhenxin Lin、Zhouzheng Xu、Yuchen Zou 等作者发布的 [CardKS · KS Card Benchmark (KSCB)](https://github.com/Calix-L/CardKS/tree/7085a424cc46104aedc6468bb93a8661e6ac8b40/KSCB) 掼蛋数据。作者在[论文第 10 节](https://arxiv.org/html/2612.18124v1#A10)注明数据集使用 [CC BY-NC 4.0 署名—非商业性使用 4.0 国际许可](https://creativecommons.org/licenses/by-nc/4.0/)。改编的牌谱沿用这一许可。使用和分享这些数据应署名、标明改动，商业用途须另行征得授权。数据作者没有为掼研的评估或建议背书。

来源为上述版本的 KSCB/data/guandan_matches.jsonl.gz，SHA-256 为 `72377a12553c85c2f3ecdc7fede553ef1382ac5465179606a623bc61f9648cfa`。

掼研将 1,305 场比赛分解为 14,823 副。根据每副实际座次解码，核对发牌、进还贡、出牌顺序、余牌与名次组合，只保留能唯一还原出牌声明的 11,925 副。改编数据从进还贡结束后开始，转换牌面和花色编码，保留级牌、打级方、首出、牌张和匿名动作。副号按全库从 1 起算，未入选的编号保留空缺。选择其他座位时会旋转座次。原始用户标识和完整事件日志不随包发布。

真人原谱展示的是记录中的实际行动。无法独立确认每一步均由本人手动操作。AI 建议和文字说明由掼研本机生成，不代表数据作者或原牌手的观点。
