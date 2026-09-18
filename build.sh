echo "warning please ensure using node version match this project"

npx quasar build -m pwa
# npx quasar build -m spa

echo copy to dist folder in local machine
dist_folder="../kikoeru-express/dist/src/public"
# 检查文件夹是否存在
if [ -d "$dist_folder" ]; then
  # 检查文件夹是否包含文件
  if [ "$(ls -A "$dist_folder")" ]; then
    # 删除文件夹下的所有内容
    rm -rf "$dist_folder"/*
    echo "delete contents under $dist_folder"
  else
    echo "no contents found under $dist_folder"
  fi
else
  echo "not exists $dist_folder "
fi

mkdir -p $dist_folder
cp -r ./dist/pwa/* "$dist_folder"
# cp ./dist/spa/* ../kikoeru-express/dist -r
echo copy finished
