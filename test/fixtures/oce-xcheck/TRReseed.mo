model TRReseed
  Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond tr(iniSet=10, minSet=0, maxSet=20, delTim=600, samplePeriod=120, numIgnReq=2, triAmo=0.1, resAmo=-0.2, maxRes=-0.6, have_hol=false);
  Modelica.Blocks.Sources.CombiTimeTable tab(table=[0,0,1;60,0,1;120,0,1;180,0,1;240,0,1;300,0,1;360,0,1;420,0,1;480,0,1;540,0,1;600,0,1;660,0,1;720,3,1;780,3,1;840,6,1;900,6,1;960,6,1;1020,6,1;1080,0,1;1140,0,1;1200,0,1;1260,0,0;1320,0,0;1380,0,1;1440,0,1;1500,0,1;1560,0,1;1620,0,1;1680,0,1;1740,0,1;1800,0,1;1860,0,1;1920,0,1;1980,0,1;2040,0,1;2100,0,1;2160,5,1;2220,5,1;2280,0,1;2340,0,1;2400,0,1;2460,0,1;2520,6,1;2580,6,1;2640,6,1;2700,6,1;2760,0,1;2820,0,0;2880,0,1;2940,0,1;3000,0,1;3060,0,1;3120,0,1;3180,0,1;3240,0,1;3300,0,1;3360,0,1;3420,0,1;3480,0,1;3540,0,1;3600,0,1;3660,0,1;3720,6,1;3780,6,1;3840,6,1;3900,6,1;3960,0,0;4020,0,1;4080,0,1;4140,0,1;4200,0,1;4260,0,1;4320,0,1;4380,0,1;4440,0,1;4500,0,1;4560,0,1;4620,0,1;4680,0,1;4740,0,1;4800,0,1;4860,0,1;4920,0,1], smoothness=Modelica.Blocks.Types.Smoothness.ConstantSegments, extrapolation=Modelica.Blocks.Types.Extrapolation.HoldLastPoint);
  Buildings.Controls.OBC.CDL.Conversions.RealToInteger reaToInt;
  Buildings.Controls.OBC.CDL.Reals.GreaterThreshold dev(t=0.5);
equation
  connect(tab.y[1], reaToInt.u);
  connect(reaToInt.y, tr.numOfReq);
  connect(tab.y[2], dev.u);
  connect(dev.y, tr.uDevSta);
end TRReseed;
