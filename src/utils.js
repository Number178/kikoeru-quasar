import axios from "axios";

/**
 * 格式化 id，适配 8 位、6 位 id，转换成带有RJ前缀的番号
 * 为了兼容BJ等其他形式的作品番号，规定：
 * 1. 保留整数末尾的12位十进制用于番号的数字部分，比如RJ01234567中的1234567，称为id数字
 * 2. 高于12位十进制的部分，存储番号类型，用来指代RJ、BJ或者其他，称为id类型
 * 3. RJ的id类型为0，向前兼容
 * 4. BJ的id类型为1
 * @param {number} id
 * @return {string}
 */
const ID_TYPE_LIST = ["RJ", "BJ", "VJ", "CC"];
const idSplitter = 1e12
export function getIdType(id) {
  const t = typeof(id);
  switch (t) {
    case "string": return id.substring(0, 2);
    case "number": return Math.floor(id / idSplitter);
    default: throw Error(`get id type failed, ${id} is unsupported type ${t}`)
  }
}
export function getIdDigit(id) {
  const t = typeof(id);
  switch (t) {
    case "string": return id.substring(2);
    case "number": return Math.floor(id % idSplitter);
    default: throw Error(`get id digit failed, ${id} is unsupported type ${t}`)
  }
}
export function formatID(idDigit) {
  if (idDigit >= 1000000) {
    // 大于 7 位数，则补全为 8 位
    return `0${idDigit}`.slice(-8);
  } else {
    // 否则补全为 6 位
    return `000000${idDigit}`.slice(-6);
  }
}
// 1 -> "RJ000001"
// 1000000 -> "RJ01000000"
// 1 * idSplitter + 1 -> "BJ000001"
// 1 * idSplitter + 1000000 -> "BJ01000000"
// 2 * idSplitter + 1 -> "VJ000001"
// 2 * idSplitter + 1000000 -> "VJ01000000"
export function idNumberToCode(id) {
  const idDigit = getIdDigit(id);
  const idType = getIdType(id);
  const idPrefix = ID_TYPE_LIST[idType];
  return `${idPrefix}${formatID(idDigit)}`;
}
// "RJ000000001" ->                  1
// "BJ000000001" -> 1 * idSplitter + 1
// "VJ000000001" -> 2 * idSplitter + 1
export function codeToIdNumber(code) {
  const upcode = code.toUpperCase();
  let idx = 0;
  for (let type of ID_TYPE_LIST) {
    if (upcode.startsWith(type)) {
      return idx * idSplitter + parseInt(upcode.substr(2))
    }
    idx++
  }
  throw Error(`unkown code format: ${code}`)
}

// 解决字符串到正则当中的问题
function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); // $& means the whole matched string
}

export function basenameWithoutExt(string) {
  const extIdx = string.lastIndexOf('.');
  return extIdx >= 0 ? string.substr(0, extIdx) : string;
}

export function extname(str) {
  const extIdx = str.lastIndexOf('.');
  return extIdx >= 0 ? str.substr(extIdx) : "";
}

export function extnameWithoutDot(str) {
  const extIdx = str.lastIndexOf('.');
  return extIdx >= 0 ? str.substr(extIdx + 1) : "";
}

export const AILyricTaskStatus = {
  NONE: 0, // 非法状态
  PENDING: 1, // 任务待申领
  TRASCRIPTING: 2, // 任务已被申领，并等待执行完成
  SUCCESS: 3, // 翻译成功
  ERROR: 4, // 翻译失败
  COUNT: 5, // 状态总数
}

export const ServerApi = {
  // page start from 1
  // workId: number, a workId like string of "01101111" should convert to number 1101111
  // fileName: string
  // status: number[] of AILyricTaskStatus.***
  // return: {
  //     "pagination": {
  //       "currentPage": 1,
  //       "pageSize": 12,
  //       "totalCount": 2
  //   },
  //   "tasks": [
  //       {
  //           "id": 10,
  //           "work_id": 1004107,
  //           "audio_path": "01_mp3/track02_小穴担当和校外学习约会.mp3",
  //           "status": 3,
  //           "worker_name": "whisper",
  //           "worker_status": "翻译进度: 100%",
  //           "title": "纯情小穴担当After"
  //       },
  //       {
  //           "id": 8,
  //           "work_id": 1004107,
  //           "audio_path": "01_mp3/track00_标题名与广告.mp3",
  //           "status": 3,
  //           "worker_name": "whisper",
  //           "worker_status": "翻译进度: 100%",
  //           "title": "纯情小穴担当After"
  //       }
  //   ]
  // }
  async searchTask(page, workId, fileName, status) {
    const url = '/api/lyric/translate';
    const params = {
      page,
      work_id: workId || 0,
      file_name: fileName || '',
      status: JSON.stringify(status || []),
    };
    const response = await axios.get(url, { params });
    return response.data;
  },

  polishTask(task) {
    const clone = Object.assign({}, task);

    const fileBasename = task.audio_path.split(/[\\/]/).pop();
    
    clone.fileName = basenameWithoutExt(fileBasename);
    clone.fileExt = extname(fileBasename);
    clone.fileBasename = fileBasename;
    return clone;
  },

  async searchWorkTask(workId, fileName, status) {
    const data = await this.searchTask(-1, workId, fileName || "", []);
    return data.tasks.map(this.polishTask);
  },

  async translateAudio(fileHash) {
    const url = `/api/lyric/translate/${fileHash}`;
    const response = await axios.put(url);
    return response.data;
  },

  // 删除一个翻译任务时，只传第一个id参数，
  // 删除多个翻译任务时，id传0，deleteIdArr传id数组，例如[1,2,333,42]
  async deleteTask(id, idArr) {
    const url = `/api/lyric/translate/${id}`;
    const response = await axios.delete(url, { data: { idArr }});
    return response.data;
  }, 

  async redoTask(id, idArr) {
    const url = `/api/lyric/translate/redo/${id}`;
    const response = await axios.post(url, { idArr });
    return response.data;
  },

  async downloadLrc(id) {
    const response = await axios.get(`/api/lyric/translate/lrc`, { params: { id } });
    return response.data.lrcContent;
  },

  async queryLyric(audioHash) {
    const response = await axios.get(`/api/media/query-lrc/${audioHash}`);
    return response.data.lyricList;
  },

  // 有歌词文件hash或者ai歌词id的情况下，获取歌词内容，返回parse好的json格式
  // lyric hash 102234/2/0
  // lyric hash 102234/2/1 ai歌词
  async fetchLyric(lyricHash) {
    const response = await axios.get(`/api/media/fetch-lrc/${lyricHash}`);
    return response.data.lrc;
  },

  // 保存歌词文件到本地，只支持vtt格式
  async saveLyric(workId, writePath, lyricLines) {
    const response = await axios.post(`/api/media/save-lrc/${workId}`, {
      writePath,
      lrc: lyricLines,
    });
    return response.data;
  },

  // 保存meta信息，包括 title、tags、vas 等 static + dynamic 字段
  async saveEditMeta(workId, meta) {
    const response = await axios.post(`/api/edit/work/${workId}`, meta);
    return response.data;
  },

  // 拉取 DLsite 最新元数据（只读预览，不写库）
  async getDlsiteMeta(workId) {
    const response = await axios.get(`/api/edit/work/${workId}/dlsite`);
    return response.data;
  },

  // 获取数据库中已有可选项，声优/标签/社团
  // candidateType: va, tag, circle
  async getCandidates(candidateType) {

    const items = (await axios.get(`/api/${candidateType}s`)).data.slice(); // 注意末尾加s表示获取多个可选项
    return items.sort((a,b) => b.count - a.count);
  },

  // 上传更新作品封面
  // coverType目前只支持main类型，'main', 'sam', '240x240', '360x360'
  async saveEditImg(workId, img_base64, coverType = "main", asFileName = "img.jpg") {
    const blob = await base64ToBlob(img_base64, "image/jpeg");
    const formData = new FormData();
    formData.append("file", blob, asFileName);
    formData.append("type", coverType);
    const response = await axios.post(`/api/edit/img/${workId}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  // 恢复原始作品封面
  async recoverEditImg(workId, coverType="main") {
    const response = await axios.post(`/api/edit/recover/img/${workId}`, {type: coverType});
    return response.data;
  },

  // 通知服务器转码音频文件
  // hash 就是track中的hash信息，包含workId和trackIndex，类似 '11020243/2'
  async askForTranscoding(hash, bitRate) {
    const response = await axios.post(`/api/media/pre-transcode/${hash}?bitRate=${bitRate}`);
    return response.data;
  },

  // 获取转码进度
  async getTranscodingStatus(hash, bitRate) {
    const response = await axios.get(`/api/media/pre-transcode/${hash}?bitRate=${bitRate}`);
    return response.data;
  },

  // 同步作品请求，获取track信息
  // host: 目标服务器，例如: http://192.168.1.10
  // metaApi: 目标服务器请求meta，例如："/api/meta/{code_for_the_work}"
  // trackApi: 目标服务器请求track，例如："/api/meta/{code_for_the_work}"
  // filter: 搜索参数
  async getSyncInfo(host, metaApi, trackApi, filter) {
    const response = await axios.get("/api/syncer", {
      params: {
        host,
        metaApi,
        trackApi,
        filter,
      }
    }); 

    return response.data.tracks;
  },

  // 发起同步作品请求
  // host: 目标服务器地址
  // code：番号标记
  // rootFolderName：存储到本地服务器的作品库名字
  // overwrite: 是否覆盖，存储目录名字为 {rootFolder}/{code} 形式，如果文件夹已存在，则需要overwrite为true时，才会删除原文件夹后重新写入
  // treeTracks: 需要下载音轨树，treeTracks中存在的作品都需要下载
  async newSyncTask(host, code, rootFolderName, overwrite, treeTracks) {
    const response = await axios.post("/api/syncer", {
      host,
      code,
      rootFolderName,
      overwrite,
      treeTracks,
    }); 
    return response.data.id;
  },

  // 获取所有同步任务状态
  async getSyncTaskListStatus() {
    const response = await axios.get("/api/syncer/task");
    return response.data.info;
  },

  async deleteSyncTask(id) {
    const response = await axios.delete(`/api/syncer/task?id=${id}`);
    return response.data.success;
  },

  async stopSyncTask(id) {
    const response = await axios.post(`/api/syncer/task/stop?id=${id}`);
    return response.data.success;
  },

  async restartSyncTask(id) {
    const response = await axios.post(`/api/syncer/task/restart?id=${id}`);
    return response.data.success;
  },

  // 获取服务器配置，config对象
  async getServerConfig() {
    const response = await axios.get('/api/config/admin');
    return response.data.config;
  }
}

// 将 Base64 转换为 Blob
function base64ToBlob(base64, mimeType="image/jpeg") {
  return new Promise((resolve, reject) => {
      const prefix = `data:${mimeType};base64,`; // 这里假设您要上传的是 PNG 图像
      const base64Data = base64.startsWith(prefix) ? base64.slice(prefix.length) : base64;
      const byteCharacters = atob(base64Data);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: mimeType });
      resolve(blob);
  });
}

export function editDistance(s1, s2) {
  s1 = s1.toLowerCase();
  s2 = s2.toLowerCase();

  var costs = new Array();
  for (var i = 0; i <= s1.length; i++) {
    var lastValue = i;
    for (var j = 0; j <= s2.length; j++) {
      if (i == 0)
        costs[j] = j;
      else {
        if (j > 0) {
          var newValue = costs[j - 1];
          if (s1.charAt(i - 1) != s2.charAt(j - 1))
            newValue = Math.min(Math.min(newValue, lastValue),
              costs[j]) + 1;
          costs[j - 1] = lastValue;
          lastValue = newValue;
        }
      }
    }
    if (i > 0)
      costs[s2.length] = lastValue;
  }
  return costs[s2.length];
}

// return [similarity in 0.0~1.0, editDistance]
export function similarity(s1, s2) {
  let longer = s1;
  let shorter = s2;
  if (s1.length < s2.length) {
    longer = s2;
    shorter = s1;
  }
  const longerLength = longer.length;
  if (longerLength == 0) {
    return 1.0;
  }

  const ed = editDistance(longer, shorter);
  return [(longerLength - ed) / parseFloat(longerLength), ed];
}

export function bidirectionSimilarity(s1, s2) {
  let longer = s1;
  let shorter = s2;
  if (s1.length < s2.length) {
    longer = s2;
    shorter = s1;
  }
  const longerLength = longer.length;
  const shorterLength = shorter.length;

  if (longerLength == 0) {
    return 1.0;
  }

  const buf = Array(longerLength).fill(0);
  for (let i = 0; i < shorterLength; ++i) {
    if (longer[i] == shorter[i]) buf[i]++;
    if (longer[longerLength - i - 1] == shorter[shorterLength - i - 1]) buf[longerLength - i]++;
  }

  const samePortion = buf.reduce((acc, x) => acc + (x == 0 ? 0 : 1), 0);
  const value =  samePortion / shorterLength;
  return value;
}

export function audioLyricNameMatch(aname, lname) {
  const oname = basenameWithoutExt(aname);
  const dname = lname;
  
  if (oname === dname) return true; // 完全相等
  else if (oname.includes(dname)) return true;

  // 相似性判断，要排除一种情况就是作品文件名称之间极其相似，只有数字序号不同，这个时候相似度极高，需要特殊处理
  
  // 针对SEなし SEなし 这类文件名进行处理
  if (oname.includes("あり") && oname.replace(/あり/g, "なし") === dname) {
    return true;
  }
  if (oname.includes("なし") && oname.replace(/なし/g, "あり") === dname) {
    return true;
  }

  // 去掉文件名中所有的数字后，检查字符串是否一致，
  // 如果一致，说明两个文件名只有数字不同，不进行任何相似度判断
  // 直接判定为不同的两个文件
  const digitDetector = /\d/g;
  if (digitDetector.test(oname) && digitDetector.test(dname) && oname.replace(digitDetector, "") === dname.replace(digitDetector, "")) {
    return false;
  }

  const [sim, ed] = similarity(oname, dname);
  if (oname.length == dname.length && ed <= 2) {
    // 如果两个字符串长度一样，编辑距离相差小于2，则认为两者是仅序号不同的文件，将其判定为不匹配的音频和字幕
    return false;
  }

  if (sim > 0.8) return true;
  else if (bidirectionSimilarity(oname, dname) > 0.9) return true;

  return false;
}

// 多关键字搜索子条件类型
export const AdvanceSearchCondType = {
  UNKNOWN: 0,
  FUZZY: 1, // 全文模糊搜索，包括标题，
  VA: 2,
  TAG: 3,
  CIRCLE: 4,
  CODE: 5, // 番号搜索，字符串：6位数字、8位数字、RJ***、BJ***、VJ***
}

export const WorkListMode = {
  PAGINATION: 'pagination',
  WATERFALL: 'waterfall',
};

export const TranscodeOption = {
  OFF: 'off',
  AAC_128: 'aac 128',
  AAC_320: 'aac 320',
};

export const InitTranscodeFromTypesDict = {
  wav: false,
  flac: false,
  avi: false,
  mp4: false,
};

// 播放器支持的倍速档位（仅在高级音频模式开启时可用）
export const PlaybackRateOptions = [
  { value: 0.5, label: '0.5×' },
  { value: 0.75, label: '0.75×' },
  { value: 1.0, label: '1.0×' },
  { value: 1.25, label: '1.25×' },
  { value: 1.5, label: '1.5×' },
  { value: 2.0, label: '2.0×' },
];
export const DefaultPlaybackRate = 1.0;

// 判断当前环境是否具备开启高级音频模式所需的 Web Audio 能力。
// 此前默认关闭是因为 iOS WebKit 的音频节点支持不完整（会出现无声/卡顿），
// 现在在支持良好的环境（如桌面 Chrome）中默认开启，iOS 仍保持默认关闭。
export function isAudioEffectSupported() {
  try {
    if (typeof window === 'undefined') return false;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;

    const requiredMethods = [
      'createMediaElementSource',
      'createAnalyser',
      'createChannelSplitter',
      'createChannelMerger',
      'createGain',
    ];
    if (!requiredMethods.every((method) => typeof AudioContextClass.prototype[method] === 'function')) {
      return false;
    }

    return !isIOSDevice();
  } catch (error) {
    console.warn('detect audio effect support failed: ', error);
    return false;
  }
}

function isIOSDevice() {
  if (typeof navigator === 'undefined') return false;
  const userAgent = navigator.userAgent || '';
  if (/iphone|ipad|ipod/i.test(userAgent)) return true;
  // iPadOS 13+ 默认使用 macOS 桌面版 UA，通过触摸点数区分
  return /macintosh/i.test(userAgent) && (navigator.maxTouchPoints || 0) > 1;
}

// 以 : 分隔的标准时间字符串，例如：1:23:56、45:56、00:23
export function formatSeconds(seconds, showMillis = false) {
  const hours = Math.floor(seconds / 3600);
  const h = `${hours}`
  const m = `${Math.floor(seconds / 60) % 60}`.padStart(2, "0")
  const s = `${Math.floor(seconds) % 60}`.padStart(2, "0")

  let ms = Math.floor(seconds * 1000) % 1000
  let mss = showMillis ? "." + `${ms}`.padStart(3, "0") : ""

  return hours === 0
    ? m + ":" + s + mss
    : h + ":" + m + ":" + s + mss
}

// 显示完整的时间信息，例如 3小时23分钟54秒、34分钟23秒
export function humanReadableSeconds(seconds) {
  const hour = Math.floor(seconds / 3600)
  const minute = Math.floor(seconds / 60) % 60
  const sec = Math.floor(seconds) % 60

  let str = ""
  if (hour > 0) str += `${hour}时`
  if (minute > 0) str += `${minute}分`
  str += `${sec}秒`
  return str
}

// 显示短的时间信息，例如 3小时23分钟、45分钟、54秒
// 小时、分钟有数时，忽略秒数
export function shortHumanReadableSeconds(seconds) {
  const hour = Math.floor(seconds / 3600)
  const minute = Math.floor(seconds / 60) % 60
  const sec = Math.floor(seconds) % 60

  let str = ""
  if (hour > 0) str += `${hour}时`
  if (minute > 0) str += `${minute}分`
  
  if (hour <= 0 && minute <= 0) {
    str += `${sec}秒`
  }
  return str
}

export function deepCopy(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function getImportantPathArr(tree) {
  const a = tree.filter(item => item.type == "folder" && item.important);
  if (a.length <= 0) return [];
  const subTree = a[0];
  return [subTree.title, ...getImportantPathArr(subTree.children)];
}

/**
 * 将字节数转换为易读的格式 (KB, MB, GB, TB, PB)
 * @param {number} bytes - 字节数
 * @param {number} decimals - 小数点后位数，默认2位
 * @returns {string} 格式化后的字符串
 */
export function formatBytes(bytes, decimals = 0) {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
  
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(decimals)) + ' ' + sizes[i];
}

// 获取文件扩展名，"path/file.txt" => ".txt"
export function getExtension(filePath) {
  if (!filePath || typeof filePath !== 'string') {
    return '';
  }
  
  // 查找最后一个点号的位置
  const lastDotIndex = filePath.lastIndexOf('.');
  
  // 如果没有点号，或者点号在路径末尾，或者点号在开头（隐藏文件）
  if (lastDotIndex === -1 || 
      lastDotIndex === filePath.length - 1 || 
      lastDotIndex === 0) {
    return '';
  }
  
  // 检查点号后面是否有路径分隔符（说明不是扩展名）
  if (filePath.indexOf('/', lastDotIndex) !== -1 || 
      filePath.indexOf('\\', lastDotIndex) !== -1) {
    return '';
  }
  
  return filePath.slice(lastDotIndex);
}

// 获取文件扩展名，"path/file.txt" => "txt"
export function getExtensionWithoutDot(filePath) {
  if (!filePath || typeof filePath !== 'string') {
    return '';
  }
  
  // 查找最后一个点号的位置
  const lastDotIndex = filePath.lastIndexOf('.');
  
  // 如果没有点号，或者点号在路径末尾，或者点号在开头（隐藏文件）
  if (lastDotIndex === -1 || 
      lastDotIndex === filePath.length - 1 || 
      lastDotIndex === 0) {
    return '';
  }
  
  // 检查点号后面是否有路径分隔符（说明不是扩展名）
  if (filePath.indexOf('/', lastDotIndex) !== -1 || 
      filePath.indexOf('\\', lastDotIndex) !== -1) {
    return '';
  }
  
  return filePath.slice(lastDotIndex + 1);
}